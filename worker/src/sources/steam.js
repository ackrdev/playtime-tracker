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

export async function resolveSteamId(input, env) {
  const value = input.trim();
  if (/^\d{17}$/.test(value)) return value;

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
      "Profil Steam introuvable. Utilise le nom de l'URL de ton profil (steamcommunity.com/id/<nom>) ou ton SteamID64.",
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
  if (!player) throw new SourceError("not_found", "Profil Steam introuvable", 404);

  // Profil ou détails des jeux privés : Steam renvoie une réponse vide.
  if (!owned?.response || owned.response.games === undefined) {
    // On indique quel compte a été trouvé : le pseudo saisi peut correspondre au compte de quelqu'un d'autre.
    throw new SourceError(
      "private",
      `Le compte trouvé est « ${player.personaname} » (${player.profileurl || steamid}) et ses jeux ne sont pas visibles. ` +
        "Si c'est bien ton compte, rends publics le profil et les « Détails des jeux » dans les paramètres de confidentialité Steam (le changement peut prendre quelques minutes). " +
        "Sinon, colle l'URL complète de ton profil Steam.",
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

export default { fetchPlaytime };
