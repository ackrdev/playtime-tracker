// Source PlayStation : API PSN non officielle (celle de l'application mobile PlayStation).
// Le relais se connecte avec le jeton NPSSO d'un compte PSN appartenant au propriétaire du site
// (secret Cloudflare PSN_NPSSO). Le visiteur ne donne que son ID en ligne.
// Limites : seuls les jeux PS4 et PS5 ont un temps de jeu ; le joueur doit autoriser
// « Jeux auxquels tu as joué » / « Tout le monde » dans ses paramètres de confidentialité.

import { SourceError } from "../errors.js";

const AUTH = "https://ca.account.sony.com/api/authz/v3/oauth";
const CLIENT_ID = "09515159-7237-4370-9b40-3806e67c0891";
// Identifiants publics de l'application mobile PlayStation (identiques pour tout le monde).
const CLIENT_BASIC = "Basic MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A=";
const REDIRECT = "com.scee.psxandroid.scecompcall://redirect";
const SCOPE = "psn:mobile.v2.core psn:clientapp";

const GAMELIST = "https://m.np.playstation.com/api/gamelist/v2/users";
const PROFILE_INTERNAL = "https://m.np.playstation.com/api/userProfile/v1/internal/users";
const PROFILE_LEGACY = "https://us-prof.np.community.playstation.net/userProfile/v1/users";
const SEARCH = "https://m.np.playstation.com/api/search/v1/universalSearch";

const PAGE_SIZE = 200;
const MAX_PAGES = 15;
const SEARCH_LIMIT = 10;

const UNAVAILABLE = () =>
  new SourceError("config", "PlayStation est momentanément indisponible sur ce site, réessaie plus tard", 503);

// Jeton d'accès gardé en mémoire tant que l'instance du relais vit (≈ 1 h de validité).
let token = null;

export function resetTokenForTests() {
  token = null;
}

async function login(env) {
  if (!env.PSN_NPSSO) throw UNAVAILABLE();

  const params = new URLSearchParams({
    access_type: "offline",
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT,
    response_type: "code",
    scope: SCOPE,
  });
  const res = await fetch(`${AUTH}/authorize?${params}`, {
    headers: { Cookie: `npsso=${env.PSN_NPSSO}` },
    redirect: "manual",
  });
  const location = res.headers.get("location") || "";
  const code = location.includes("?code=") ? new URL(location.replace(REDIRECT, "https://redirect")).searchParams.get("code") : null;
  if (!code) {
    console.error("PSN : jeton NPSSO refusé ou expiré, à renouveler (secret PSN_NPSSO)");
    throw UNAVAILABLE();
  }

  const tokenRes = await fetch(`${AUTH}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: CLIENT_BASIC },
    body: new URLSearchParams({ code, redirect_uri: REDIRECT, grant_type: "authorization_code", token_format: "jwt" }),
  });
  const data = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !data.access_token) {
    console.error("PSN : échange du code refusé", tokenRes.status);
    throw UNAVAILABLE();
  }
  token = { value: data.access_token, expires: Date.now() + (Number(data.expires_in) || 3600) * 1000 - 60_000 };
  return token.value;
}

async function accessToken(env) {
  if (token && token.expires > Date.now()) return token.value;
  return login(env);
}

// Appel authentifié ; renvoie { status, body }. Un jeton périmé est renouvelé une fois.
async function callPsn(url, env, init = {}, retried = false) {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken(env)}`, "Content-Type": "application/json", ...init.headers },
  });
  if (res.status === 401 && !retried) {
    token = null;
    return callPsn(url, env, init, true);
  }
  if (res.status === 429) throw new SourceError("rate_limited", "PlayStation limite les requêtes, réessaie dans quelques minutes", 429);
  if (res.status >= 500) throw new SourceError("upstream", "Les serveurs PlayStation ne répondent pas, réessaie plus tard", 502);
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

// "PT228H56M33S" ou "P1DT2H3M" → minutes
export function durationToMinutes(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(iso || "");
  if (!m) return 0;
  const [, d = 0, h = 0, min = 0, s = 0] = m;
  return Math.round(Number(d) * 1440 + Number(h) * 60 + Number(min) + Number(s) / 60);
}

// Les ID en ligne PSN font 3 à 16 caractères : lettres, chiffres, - et _.
const ONLINE_ID = /^[A-Za-z][A-Za-z0-9_-]{2,15}$/;
const ACCOUNT_ID = /^\d{6,20}$/;

async function resolveAccount(user, env) {
  const value = user.trim();
  if (ACCOUNT_ID.test(value)) {
    const { status, body } = await callPsn(`${PROFILE_INTERNAL}/${value}/profiles`, env);
    if (status !== 200 || !body?.onlineId) throw notFound();
    return { accountId: value, onlineId: body.onlineId, avatar: pickAvatar(body.avatars) };
  }
  if (!ONLINE_ID.test(value)) throw new SourceError("bad_user", "ID en ligne PSN invalide");

  const fields = "onlineId,accountId,avatarUrls";
  const { status, body } = await callPsn(`${PROFILE_LEGACY}/${encodeURIComponent(value)}/profile2?fields=${fields}`, env);
  const profile = body?.profile;
  if (status !== 200 || !profile?.accountId) throw notFound();
  return { accountId: profile.accountId, onlineId: profile.onlineId, avatar: profile.avatarUrls?.[0]?.avatarUrl || null };
}

function pickAvatar(avatars) {
  if (!Array.isArray(avatars) || !avatars.length) return null;
  return (avatars.find((a) => a.size === "m") || avatars[0]).url || null;
}

function notFound() {
  return new SourceError("not_found", "ID en ligne PSN introuvable. Vérifie l'orthographe (c'est le pseudo affiché sur ta console).", 404);
}

async function fetchPlaytime(user, env) {
  const account = await resolveAccount(user, env);

  const titles = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({
      categories: "ps4_game,ps5_native_game",
      limit: String(PAGE_SIZE),
      offset: String(page * PAGE_SIZE),
    });
    const { status, body } = await callPsn(`${GAMELIST}/${account.accountId}/titles?${params}`, env);
    if (status === 403 || status === 404) {
      throw new SourceError(
        "private",
        `Les jeux de « ${account.onlineId} » sont privés. Sur la console : Paramètres → Utilisateurs et comptes → Confidentialité → « Jeux auxquels tu as joué » → Tout le monde.`,
        403,
      );
    }
    if (status !== 200 || !Array.isArray(body?.titles)) {
      throw new SourceError("upstream", "PlayStation a renvoyé une réponse inattendue, réessaie plus tard", 502);
    }
    titles.push(...body.titles);
    const total = Number(body.totalItemCount) || 0;
    if (body.titles.length < PAGE_SIZE || titles.length >= total) break;
  }

  // Un même jeu peut apparaître en version PS4 et PS5 : on regroupe par « concept ».
  const byGame = new Map();
  for (const t of titles) {
    const minutes = durationToMinutes(t.playDuration);
    const key = t.concept?.id ? `c${t.concept.id}` : t.titleId;
    const entry = byGame.get(key);
    const last = t.lastPlayedDateTime || null;
    if (entry) {
      entry.minutes += minutes;
      if (last && (!entry.lastPlayed || last > entry.lastPlayed)) entry.lastPlayed = last;
    } else
      byGame.set(key, {
        id: key,
        name: t.concept?.name || t.localizedName || t.name,
        minutes,
        icon: t.localizedImageUrl || t.imageUrl || null,
        cover: t.localizedImageUrl || t.imageUrl || null,
        lastPlayed: last, // date de dernière partie (ISO), pour le Wrapped de l'année
      });
  }

  return {
    platform: "psn",
    account: { id: account.accountId, name: account.onlineId, avatar: account.avatar, url: null },
    games: [...byGame.values()].filter((g) => g.minutes > 0).sort((a, b) => b.minutes - a.minutes),
  };
}

async function search(query, env) {
  const { status, body } = await callPsn(SEARCH, env, {
    method: "POST",
    body: JSON.stringify({ searchTerm: query.trim(), domainRequests: [{ domain: "SocialAllAccounts" }] }),
  });
  if (status !== 200) throw new SourceError("upstream", "La recherche PlayStation ne répond pas, réessaie plus tard", 502);
  const domain = body?.domainResponses?.[0];
  const results = (domain?.results || []).slice(0, SEARCH_LIMIT).map((r) => {
    const s = r.socialMetadata || {};
    return {
      id: s.accountId,
      name: s.onlineId,
      avatar: s.avatarUrl || null,
      url: null,
      country: s.country ? s.country.toUpperCase() : null,
      details: [s.verifiedUserName, s.isOfficiallyVerified && "compte vérifié"].filter(Boolean),
      // La confidentialité des jeux n'est connue qu'après le choix du compte.
      gamesPublic: true,
      badge: s.isPsPlus ? "PS Plus" : "PSN",
    };
  }).filter((r) => r.id && r.name);
  return { total: Number(domain?.totalResultCount) || results.length, results };
}

export default { fetchPlaytime, search };
