// Genres des jeux via RAWG (https://rawg.io/apidocs), clé gratuite dans le secret RAWG_API_KEY.
// Route : /api/genres?g=<nom du jeu>&g=<autre jeu>… (au plus MAX_GAMES par appel)
// Réponse : { genres: { "<nom envoyé>": ["Action", "RPG"] | [] } }
// Chaque jeu est mis en cache 30 jours : les genres ne changent pas, et RAWG limite le nombre d'appels.

import { SourceError } from "./errors.js";

const API = "https://api.rawg.io/api/games";
export const MAX_GAMES = 15; // Cloudflare limite le nombre d'appels sortants par requête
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

async function lookup(name, env) {
  const params = new URLSearchParams({ key: env.RAWG_API_KEY, search: name, search_precise: "true", page_size: "3" });
  const res = await fetch(`${API}?${params}`, { headers: { "User-Agent": "playtime-tracker" } });
  if (res.status === 401 || res.status === 403) {
    console.error("RAWG : clé refusée (secret RAWG_API_KEY)");
    throw new SourceError("config", "Genres momentanément indisponibles", 503);
  }
  if (!res.ok) return null; // erreur passagère : pas mis en cache
  const data = await res.json().catch(() => null);
  const game = (data?.results || []).find((g) => sameGame(name, g.name));
  return (game?.genres || []).map((g) => FRENCH[g.slug] || g.name);
}

export async function handleGenres(url, env, ctx) {
  if (!env.RAWG_API_KEY) throw new SourceError("config", "Genres momentanément indisponibles", 503);
  const names = [...new Set(url.searchParams.getAll("g").map((n) => n.trim()).filter((n) => n && n.length <= 200))];
  if (!names.length || names.length > MAX_GAMES) {
    throw new SourceError("bad_request", `Entre 1 et ${MAX_GAMES} jeux par appel`, 400);
  }

  const cache = typeof caches !== "undefined" ? caches.default : null;
  const entries = await Promise.all(
    names.map(async (name) => {
      const key = new Request(`https://cache.local/genres/${encodeURIComponent(normalize(name))}`);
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
