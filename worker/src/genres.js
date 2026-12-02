// Genres des jeux.
// 1. Base intégrée data/genres-db.js (jeux et séries les plus joués, genres fins).
// 2. Sinon, boutique Steam (sans clé ; la plupart des jeux PlayStation et Xbox y sont aussi).
// Si le secret RAWG_API_KEY existe : RAWG (https://rawg.io/apidocs), plus précis (Tir, Plateforme…).
// Route : /api/genres?g=<nom du jeu>&g=<autre jeu>… (au plus MAX_GAMES par appel)
// Réponse : { genres: { "<nom envoyé>": ["Action", "RPG"] | [] } }
// Chaque jeu est mis en cache 30 jours : les genres ne changent pas, et les sources limitent les appels.

import { SourceError } from "./errors.js";
import { DB, GENRES } from "./data/genres-db.js";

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
    .replace(/[^a-z0-9]/g, "")
    .replace(/^the(?=.{4})/, "");

// ---------- Base intégrée (data/genres-db.js) ----------

const KNOWN = new Set(GENRES);
const SHORT = 3;
// Ce qui peut suivre un nom court : numéro ou chiffre romain (« GTA V », « NHL 24 »).
const VARIANT = /^(\d+|[ivx]+)$/;

const ENTRIES = DB.split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => {
    const i = line.lastIndexOf(" : ");
    const genres = line.slice(i + 3).split(",").map((g) => g.trim()).filter((g) => KNOWN.has(g));
    return { key: normalize(line.slice(0, i)), genres };
  })
  .filter((e) => e.key && e.genres.length)
  .sort((a, b) => b.key.length - a.key.length); // le préfixe le plus long d'abord

export function lookupDb(name) {
  const n = normalize(name);
  if (!n) return null;
  for (const e of ENTRIES) {
    if (!n.startsWith(e.key)) continue;
    const rest = n.slice(e.key.length);
    if (!rest || e.key.length > SHORT || VARIANT.test(rest)) return e.genres;
  }
  return null;
}

// Genres de la boutique Steam ramenés aux catégories du site.
const STEAM_MAP = {
  action: "Action",
  aventure: "Aventure",
  rpg: "RPG",
  strategie: "Stratégie",
  simulation: "Simulation",
  course: "Course",
  sport: "Sport",
  sports: "Sport",
  massivementmultijoueur: "MMO",
  occasionnel: "Occasionnel",
  independant: "Indépendant",
};
const FILLERS = new Set(["Occasionnel", "Indépendant"]);

export function mapSteamGenres(list) {
  const mapped = [...new Set(list.map((g) => STEAM_MAP[normalize(g)] || g))];
  const real = mapped.filter((g) => !FILLERS.has(g));
  return (real.length ? real : mapped).slice(0, 2);
}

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
  return mapSteamGenres((data.data?.genres || []).filter((g) => !STEAM_NOT_GENRES.has(String(g.id))).map((g) => g.description));
}

const lookup = (name, env) => (env.RAWG_API_KEY ? lookupRawg(name, env) : lookupSteam(name));

// ---------- Suggestions « Ton prochain jeu » ----------
// Jeux ou séries de la base intégrée dont le genre principal est le genre préféré du visiteur,
// hors jeux déjà joués. Sont exclus les jeux gratuits (rien à acheter) et les exclusivités Nintendo
// (pas vendues sous forme de clé).
const NOT_FOR_SALE = new Set(
  [
    "Fortnite", "Apex Legends", "Valorant", "League of Legends", "Dota", "Dota 2", "Warframe", "Genshin Impact", "Honkai: Star Rail",
    "Honkai Impact", "Wuthering Waves", "Zenless Zone Zero", "Marvel Rivals", "The Finals", "XDefiant", "Splitgate", "Paladins",
    "Rogue Company", "Smite", "Brawlhalla", "MultiVersus", "Roblox", "VRChat", "Lost Ark", "Throne and Liberty", "Call of Duty: Warzone",
    "PUBG", "PUBG: BATTLEGROUNDS", "Counter-Strike", "Overwatch", "Team Fortress", "Hearthstone", "Marvel Snap", "Legends of Runeterra",
    "Gwent", "Pokémon Unite", "Arena of Valor", "Deadlock", "Predecessor", "Fall Guys", "Rocket League", "eFootball", "Destiny",
    "Clash Royale", "Clash of Clans", "MapleStory", "Dofus", "Wakfu", "Neverwinter", "Albion Online", "RuneScape", "Old School RuneScape",
    "Super Mario", "Mario", "Mario Kart", "Mario Party", "Mario + Rabbids", "The Legend of Zelda", "Zelda", "Pokémon", "Kirby", "Metroid",
    "Splatoon", "Fire Emblem", "Xenoblade", "Animal Crossing", "Super Smash Bros", "Donkey Kong", "Advance Wars", "Wii Sports",
    "Nintendo Switch Sports", "Rhythm Heaven", "Tetris 99", "Lego", "Mafia", "GTA", "Skyrim", "FINAL FANTASY", "DRAGON QUEST", "KINGDOM HEARTS",
    "Pro Evolution Soccer", "NBA Live", "Spec Ops", "Gran Turismo", "Bloodborne", "Demon's Souls", "Killzone", "Resistance",
    "Infamous", "inFAMOUS", "Dreams", "LittleBigPlanet", "Sackboy", "Astro Bot", "ASTRO's PLAYROOM",
    "DARK SOULS", "TEKKEN", "DRAGON BALL", "NARUTO", "SOULCALIBUR", "EA SPORTS FC™", "EA SPORTS WRC", "EA SPORTS UFC", "Les Sims",
  ].map(normalize),
);

export function suggest(url) {
  const wanted = (url.searchParams.get("genre") || "").trim();
  const played = url.searchParams.getAll("played").map(normalize).filter(Boolean);
  const n = Math.min(12, Math.max(1, Number(url.searchParams.get("n")) || 6));
  if (!wanted) throw new SourceError("bad_request", "Genre manquant", 400);

  const seen = new Set();
  const results = [];
  for (const line of DB.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.lastIndexOf(" : ");
    const name = t.slice(0, i);
    const genres = t.slice(i + 3).split(",").map((g) => g.trim());
    const key = normalize(name);
    if (genres[0] !== wanted || NOT_FOR_SALE.has(key) || key.length < 4 || seen.has(key)) continue;
    // Déjà joué : un jeu joué commence par ce nom de série, ou l'inverse
    if (played.some((p) => p.startsWith(key) || key.startsWith(p))) continue;
    seen.add(key);
    results.push(name);
  }
  // Ordre stable mais varié selon le profil (pas toujours les mêmes premiers jeux de la liste)
  const seed = played.join("").length;
  const picked = results.map((name, i) => [((i + 1) * 2654435761 + seed * 40503) % 4294967296, name]).sort((a, b) => a[0] - b[0]).slice(0, n);
  return { genre: wanted, results: picked.map(([, name]) => name) };
}

export async function handleGenres(url, env, ctx) {
  const names = [...new Set(url.searchParams.getAll("g").map((n) => n.trim()).filter((n) => n && n.length <= 200))];
  if (!names.length || names.length > MAX_GAMES) {
    throw new SourceError("bad_request", `Entre 1 et ${MAX_GAMES} jeux par appel`, 400);
  }

  const cache = typeof caches !== "undefined" ? caches.default : null;
  const entries = await Promise.all(
    names.map(async (name) => {
      const known = lookupDb(name);
      if (known) return [name, known];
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
