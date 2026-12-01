// Source Overwatch : OverFast API (https://overfast-api.tekrop.fr), non officielle et sans clé.
// Elle lit les profils de carrière publics de Blizzard.
// Accepte un BattleTag (Nom#1234), un pseudo seul (recherche) ou l'identifiant Blizzard renvoyé par la recherche.

import { SourceError } from "../errors.js";

const API = "https://overfast-api.tekrop.fr";
const SEARCH_LIMIT = 10;

// "Nom#1234" → "Nom-1234" ; un identifiant Blizzard ("abc…|def…") est gardé tel quel.
export function toPlayerId(input) {
  let value = input.trim();
  try {
    value = decodeURIComponent(value); // l'identifiant Blizzard arrive parfois encodé (%7C)
  } catch {
    // pseudo contenant un « % » isolé : on le garde tel quel
  }
  return value.replace(/#(\d+)$/, "-$1");
}

async function callOverfast(path) {
  const res = await fetch(API + path, { headers: { "User-Agent": "playtime-tracker" } });
  if (res.status === 404) return null;
  if (res.status === 429) throw new SourceError("rate_limited", "Trop de requêtes Overwatch, réessaie dans quelques minutes", 429);
  if (!res.ok) throw new SourceError("upstream", "Les serveurs Blizzard ou OverFast ne répondent pas, réessaie plus tard", 502);
  return res.json();
}

async function fetchPlaytime(user) {
  const playerId = toPlayerId(user);
  if (!playerId || playerId.length > 120) throw new SourceError("bad_user", "BattleTag invalide");
  const encoded = encodeURIComponent(playerId);

  const [summary, stats] = await Promise.all([
    callOverfast(`/players/${encoded}/summary`),
    callOverfast(`/players/${encoded}/stats/summary`),
  ]);

  if (!summary) {
    throw new SourceError(
      "not_found",
      "Profil Overwatch introuvable. Vérifie le BattleTag (Nom#1234, majuscules comprises) et que le profil de carrière est public.",
      404,
    );
  }

  const seconds = stats?.general?.time_played;
  if (typeof seconds !== "number") {
    throw new SourceError(
      "private",
      `Le profil Overwatch de « ${summary.username} » est privé. Dans le jeu : Options → Social → Visibilité du profil de carrière → Public.`,
      403,
    );
  }

  return {
    platform: "overwatch",
    account: {
      id: playerId,
      name: summary.username,
      avatar: summary.avatar || null,
      url: null,
    },
    games: seconds > 0 ? [{ id: "overwatch-2", name: "Overwatch 2", minutes: Math.round(seconds / 60), icon: null }] : [],
  };
}

async function search(query) {
  const playerId = toPlayerId(query);
  const params = new URLSearchParams({ name: playerId, limit: String(SEARCH_LIMIT) });
  const data = await callOverfast(`/players?${params}`);
  const results = (data?.results || []).slice(0, SEARCH_LIMIT).map((p) => ({
    id: decodeURIComponent(p.player_id),
    name: p.name,
    avatar: p.avatar || null,
    url: null,
    details: [p.title && `Titre : ${p.title}`].filter(Boolean),
    gamesPublic: Boolean(p.is_public),
    badge: p.is_public ? "profil public" : null,
  }));
  return { total: Number(data?.total) || results.length, results };
}

export default { fetchPlaytime, search };
