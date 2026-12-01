// Genres des jeux.
// Par défaut : boutique Steam (sans clé ; la plupart des jeux PlayStation et Xbox y sont aussi).
// Si le secret RAWG_API_KEY existe : RAWG (https://rawg.io/apidocs), plus précis (Tir, Plateforme…).
// Route : /api/genres?g=<nom du jeu>&g=<autre jeu>… (au plus MAX_GAMES par appel)
// Réponse : { genres: { "<nom envoyé>": ["Action", "RPG"] | [] } }
// Chaque jeu est mis en cache 30 jours : les genres ne changent pas, et les sources limitent les appels.

import { SourceError } from "./errors.js";

const RAWG = "https://api.rawg.io/api/games";
const STORE = "https://store.steampowered.com/api";
export const MAX_GAMES = 10; // Cloudflare limite le nombre d'appels sortants par requête (≤ 4 par jeu)
// Catégories de la boutique Steam qui ne sont pas des genres
const STEAM_NOT_GENRES = new Set(["37", "70", "57", "58", "51", "53", "52", "55", "56", "54", "59", "60", "81", "84"]);
const CACHE_SECONDS = 30 * 24 * 3600;

const FRENCH = {
  action: "Action",
  indie: "Indépendant",
  adventure: "Aventure",
  "role-playing-games-rpg": "RPG",
  strategy: "Stratégie",
  shooter: "Tir",
  casual: "Casual",
  simulation: "Simulation",
  puzzle: "Réflexion",
  arcade: "Arcade",
  platformer: "Plateforme",
  "massively-multiplayer": "MMO",
  racing: "Course",
  sports: "Sport",
  fighting: "Combat",
  family: "Famille",
  "board-games": "Jeux de société",
  educational: "Éducatif",
  card: "Cartes",
};

export const normalize = (name) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[™®©]/g, "")
    .replace(/[^a-z0-9]/g, "");

// Le premier résultat RAWG n'est gardé que s'il correspond vraiment au jeu cherché.
function sameGame(wanted, found) {
  const a = normalize(wanted);
  const b = normalize(found || "");
  return a && b && (a === b || a.startsWith(b) || b.startsWith(a));
}

async function lookupRawg(name, env) {
  const params = new URLSearchParams({ key: env.RAWG_API_KEY, search: name, search_precise: "true", page_size: "3" });
  const res = await fetch(`${RAWG}?${params}`, { headers: { "User-Agent": "playtime-tracker" } });
  if (res.status === 401 || res.status === 403) {
    console.error("RAWG : clé refusée (secret RAWG_API_KEY)");
    throw new SourceError("config", "Genres momentanément indisponibles", 503);
  }
  if (!res.ok) return null; // erreur passagère : pas mis en cache
  const data = await res.json().catch(() => null);
  const game = (data?.results || []).find((g) => sameGame(name, g.name));
  return (game?.genres || []).map((g) => FRENCH[g.slug] || g.name);
}

async function lookupSteam(name) {
  const headers = { "User-Agent": "playtime-tracker" };
  const search = await fetch(`${STORE}/storesearch/?${new URLSearchParams({ term: name, l: "french", cc: "FR" })}`, { headers });
  if (!search.ok) return null;
  const found = await search.json().catch(() => null);
  const item = (found?.items || []).find((i) => (!i.type || i.type === "app") && sameGame(name, i.name));
  if (!item) return found ? [] : null;

  const details = await fetch(`${STORE}/appdetails?${new URLSearchParams({ appids: String(item.id), l: "french" })}`, { headers });
  if (!details.ok) return null;
  const data = (await details.json().catch(() => null))?.[item.id];
  if (!data) return null;
  if (!data.success) return [];
  return (data.data?.genres || []).filter((g) => !STEAM_NOT_GENRES.has(String(g.id))).map((g) => g.description);
}

const lookup = (name, env) => (env.RAWG_API_KEY ? lookupRawg(name, env) : lookupSteam(name));

export async function handleGenres(url, env, ctx) {
  const names = [...new Set(url.searchParams.getAll("g").map((n) => n.trim()).filter((n) => n && n.length <= 200))];
  if (!names.length || names.length > MAX_GAMES) {
    throw new SourceError("bad_request", `Entre 1 et ${MAX_GAMES} jeux par appel`, 400);
  }

  const cache = typeof caches !== "undefined" ? caches.default : null;
  const entries = await Promise.all(
    names.map(async (name) => {
      const source = env.RAWG_API_KEY ? "rawg" : "steam";
      const key = new Request(`https://cache.local/genres/${source}/${encodeURIComponent(normalize(name))}`);
      const hit = cache && (await cache.match(key));
      if (hit) return [name, await hit.json()];
      const genres = await lookup(name, env);
      if (genres && cache) {
        const stored = new Response(JSON.stringify(genres), { headers: { "Cache-Control": `max-age=${CACHE_SECONDS}` } });
        ctx?.waitUntil?.(cache.put(key, stored));
      }
      return [name, genres || []];
    }),
  );
  return { genres: Object.fromEntries(entries) };
}
