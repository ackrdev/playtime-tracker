// Source Steam : API Web officielle.
// Accepte un SteamID64, une URL de profil (/profiles/<id> ou /id/<nom>) ou un nom d'URL personnalisée.
// Nécessite le secret STEAM_API_KEY (https://steamcommunity.com/dev/apikey).

import { SourceError } from "../errors.js";

const API = "https://api.steampowered.com";

async function callSteam(path, params, env) {
  const url = new URL(API + path);
  url.search = new URLSearchParams({ key: env.STEAM_API_KEY, format: "json", ...params });
  const res = await fetch(url, { headers: { "User-Agent": "playtime-tracker" } });
  if (res.status === 403 || res.status === 401) {
    throw new SourceError("config", "Clé API Steam invalide côté serveur", 500);
  }
  if (res.status === 429) {
    throw new SourceError("rate_limited", "Steam limite les requêtes, réessaie dans quelques minutes", 429);
  }
  if (!res.ok) throw new SourceError("upstream", `Steam a répondu ${res.status}`, 502);
  return res.json();
}

// Code ami Steam (Steam → Amis → Ajouter un ami) : c'est l'identifiant de compte 32 bits,
// converti en SteamID64 par un simple calcul, sans aucune requête ni recherche.
export function friendCodeToSteamId(code) {
  const n = BigInt(code);
  if (n <= 0n || n > 4294967295n) return null;
  return String(76561197960265728n + n);
}

export const isFriendCode = (value) => /^\d{5,10}$/.test(value.trim());

export async function resolveSteamId(input, env) {
  const value = input.trim();
  if (/^\d{17}$/.test(value)) return value;
  if (isFriendCode(value)) {
    const id = friendCodeToSteamId(value);
    if (id) return id;
  }

  const profile = value.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
  if (profile) return profile[1];

  const custom = value.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  const vanity = custom ? custom[1] : value;
  if (!/^[A-Za-z0-9_-]{2,64}$/.test(vanity)) {
    throw new SourceError("bad_user", "Pseudo Steam invalide");
  }

  const data = await callSteam("/ISteamUser/ResolveVanityURL/v1/", { vanityurl: vanity }, env);
  if (data?.response?.success !== 1) {
    throw new SourceError(
      "not_found",
      "Profil Steam introuvable. Utilise ton code ami (Steam → Amis → Ajouter un ami) ou l'URL de ton profil.",
      404,
    );
  }
  return data.response.steamid;
}

async function fetchPlaytime(user, env) {
  if (!env.STEAM_API_KEY) throw new SourceError("config", "Clé API Steam non configurée sur le relais", 500);

  const steamid = await resolveSteamId(user, env);

  const [summary, owned] = await Promise.all([
    callSteam("/ISteamUser/GetPlayerSummaries/v2/", { steamids: steamid }, env),
    callSteam(
      "/IPlayerService/GetOwnedGames/v1/",
      { steamid, include_appinfo: "1", include_played_free_games: "1" },
      env,
    ),
  ]);

  const player = summary?.response?.players?.[0];
  if (!player) {
    throw new SourceError(
      "not_found",
      isFriendCode(user) ? "Aucun compte Steam avec ce code ami. Vérifie-le dans Steam → Amis → Ajouter un ami." : "Profil Steam introuvable",
      404,
    );
  }

  // Profil ou détails des jeux privés : Steam renvoie une réponse vide.
  if (!owned?.response || owned.response.games === undefined) {
    // On indique quel compte a été trouvé : le pseudo saisi peut correspondre au compte de quelqu'un d'autre.
    throw new SourceError(
      "private",
      `Le compte trouvé est « ${player.personaname} » (${player.profileurl || steamid}) et ses jeux ne sont pas visibles. ` +
        "Si c'est bien ton compte, rends publics le profil et les « Détails des jeux » dans les paramètres de confidentialité Steam (le changement peut prendre quelques minutes). " +
        "Sinon, utilise ton code ami Steam (Steam → Amis → Ajouter un ami) : il désigne ton compte exact.",
      403,
    );
  }

  const games = owned.response.games
    .filter((g) => g.playtime_forever > 0)
    .map((g) => ({
      id: String(g.appid),
      name: g.name || `App ${g.appid}`,
      minutes: g.playtime_forever,
      icon: g.img_icon_url
        ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg`
        : null,
      // Bannière de la boutique (460×215), pour les vignettes et le podium
      cover: `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg`,
      // Date de dernière partie (Steam la donne en secondes Unix ; 0 = inconnue)
      lastPlayed: g.rtime_last_played ? new Date(g.rtime_last_played * 1000).toISOString() : null,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  return {
    platform: "steam",
    account: {
      id: steamid,
      name: player.personaname,
      avatar: player.avatarmedium || null,
      url: player.profileurl || `https://steamcommunity.com/profiles/${steamid}`,
    },
    games,
  };
}

// ---------- Recherche par pseudo affiché ----------
// L'API officielle ne permet pas de chercher par pseudo affiché : on utilise la recherche
// de la communauté Steam (non officielle, peut changer sans préavis). Le site retombe
// alors sur la saisie d'URL de profil.

const SEARCH_LIMIT = 10;
const STEAMID64_BASE = 76561197960265728n;

const decodeHtml = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

export function parseSearchHtml(html) {
  return html
    .split(/class="search_row"/)
    .slice(1)
    .map((row) => {
      const accountId = row.match(/data-miniprofile="(\d+)"/)?.[1];
      const name = row.match(/class="searchPersonaName"[^>]*>([^<]*)</)?.[1];
      if (!accountId || name === undefined) return null;
      return {
        id: String(STEAMID64_BASE + BigInt(accountId)),
        name: decodeHtml(name).trim(),
        avatar: row.match(/class="avatarMedium"><a [^>]*><img src="([^"]+)"/)?.[1] || null,
        url: row.match(/class="searchPersonaName" href="([^"]+)"/)?.[1] || null,
        country: row.match(/countryflags\/([a-z]{2})\.gif/)?.[1]?.toUpperCase() || null,
      };
    })
    .filter(Boolean);
}

async function searchCommunity(query) {
  // La recherche exige un cookie sessionid identique au paramètre ; une valeur aléatoire suffit.
  const sessionid = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const url = new URL("https://steamcommunity.com/search/SearchCommunityAjax");
  url.search = new URLSearchParams({ text: query, filter: "users", sessionid, steamid_user: "false", page: "1" });
  const res = await fetch(url, { headers: { Cookie: `sessionid=${sessionid}`, "User-Agent": "playtime-tracker" } });
  if (res.status === 429) throw new SourceError("rate_limited", "Steam limite les recherches, réessaie dans quelques minutes", 429);
  const data = res.ok ? await res.json().catch(() => null) : null;
  if (data?.success !== 1 || typeof data.html !== "string") {
    throw new SourceError("search_unavailable", "La recherche par pseudo Steam est indisponible : colle l'URL de ton profil.", 503);
  }
  return { total: Number(data.search_result_count) || 0, results: parseSearchHtml(data.html) };
}

async function search(query, env) {
  if (!env.STEAM_API_KEY) throw new SourceError("config", "Clé API Steam non configurée sur le relais", 500);

  // Une URL de profil ou un SteamID64 n'a pas besoin de recherche.
  const direct = /^\d{17}$/.test(query) || isFriendCode(query) || /steamcommunity\.com\/(profiles|id)\//i.test(query);
  let found;
  let unavailable = false;
  if (direct) {
    found = { total: 1, results: [{ id: await resolveSteamId(query, env) }] };
  } else {
    try {
      found = await searchCommunity(query);
    } catch (err) {
      if (!(err instanceof SourceError) || !["rate_limited", "search_unavailable"].includes(err.code)) throw err;
      // Recherche bloquée par Steam : on tente le pseudo comme nom d'URL de profil (API officielle),
      // et on le PROPOSE au visiteur au lieu de le choisir à sa place.
      unavailable = true;
      const id = await resolveSteamId(query, env).catch(() => null);
      found = { total: id ? 1 : 0, results: id ? [{ id }] : [] };
    }
  }

  const candidates = found.results.slice(0, SEARCH_LIMIT);
  if (!candidates.length) return { total: 0, results: [], ...(unavailable && { unavailable: true }) };

  // Infos officielles pour distinguer les comptes : date de création, visibilité, nombre de jeux.
  const summary = await callSteam("/ISteamUser/GetPlayerSummaries/v2/", { steamids: candidates.map((c) => c.id).join(",") }, env);
  const players = Object.fromEntries((summary?.response?.players || []).map((p) => [p.steamid, p]));
  // Code ami ou identifiant qui ne correspond à aucun compte : rien à proposer.
  if (direct && !candidates.some((c) => players[c.id])) return { total: 0, results: [] };

  const results = await Promise.all(
    candidates.map(async (c) => {
      const p = players[c.id] || {};
      const profilePublic = p.communityvisibilitystate === 3;
      let gameCount = null;
      if (profilePublic) {
        const owned = await callSteam("/IPlayerService/GetOwnedGames/v1/", { steamid: c.id, include_played_free_games: "1" }, env).catch(() => null);
        gameCount = owned?.response?.game_count ?? null;
      }
      return {
        id: c.id,
        name: p.personaname || c.name,
        avatar: p.avatarmedium || c.avatar || null,
        url: p.profileurl || c.url || `https://steamcommunity.com/profiles/${c.id}`,
        country: p.loccountrycode || c.country || null,
        createdYear: p.timecreated ? new Date(p.timecreated * 1000).getUTCFullYear() : null,
        gamesPublic: gameCount !== null,
        gameCount,
      };
    }),
  );

  return { total: found.total, results, ...(unavailable && { unavailable: true }) };
}

// ---------- Amis Steam (API officielle) ----------
// Sert à retrouver un ami par son pseudo pour la comparaison, sans la recherche communautaire
// (que Steam peut bloquer). La liste d'amis doit être publique.

const FRIENDS_MAX = 300;

async function friends(user, env) {
  if (!env.STEAM_API_KEY) throw new SourceError("config", "Clé API Steam non configurée sur le relais", 500);
  const steamid = await resolveSteamId(user, env);

  const url = new URL(API + "/ISteamUser/GetFriendList/v1/");
  url.search = new URLSearchParams({ key: env.STEAM_API_KEY, steamid, relationship: "friend", format: "json" });
  const res = await fetch(url, { headers: { "User-Agent": "playtime-tracker" } });
  // Liste d'amis privée : Steam répond 401 (ce n'est pas un problème de clé ici).
  if (res.status === 401 || res.status === 403) {
    throw new SourceError("private", "Ta liste d'amis Steam est privée.", 403);
  }
  if (res.status === 429) throw new SourceError("rate_limited", "Steam limite les requêtes, réessaie dans quelques minutes", 429);
  if (!res.ok) throw new SourceError("upstream", `Steam a répondu ${res.status}`, 502);
  const data = await res.json().catch(() => null);

  const ids = (data?.friendslist?.friends || []).map((f) => f.steamid).slice(0, FRIENDS_MAX);
  const players = [];
  for (let i = 0; i < ids.length; i += 100) {
    const summary = await callSteam("/ISteamUser/GetPlayerSummaries/v2/", { steamids: ids.slice(i, i + 100).join(",") }, env);
    players.push(...(summary?.response?.players || []));
  }
  const results = players
    .map((p) => ({
      id: p.steamid,
      name: p.personaname,
      avatar: p.avatarmedium || null,
      url: p.profileurl || `https://steamcommunity.com/profiles/${p.steamid}`,
      country: p.loccountrycode || null,
      profilePublic: p.communityvisibilitystate === 3,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return { total: results.length, results };
}

export default { fetchPlaytime, search, friends };
