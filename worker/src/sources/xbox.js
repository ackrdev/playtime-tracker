// Source Xbox : OpenXBL (https://xbl.io), relais non officiel vers les services Xbox Live.
// Nécessite le secret OPENXBL_API_KEY (clé créée sur xbl.io par le propriétaire du site).
// Accepte un gamertag ou un XUID (identifiant numérique renvoyé par la recherche).
// Temps de jeu : statistique « MinutesPlayed » de Microsoft, pour les jeux Xbox et PC (Game Pass, Microsoft Store).

import { SourceError } from "../errors.js";

const API = "https://xbl.io/api/v2";
const STATS_BATCH = 100; // titres par requête de statistiques
const SEARCH_LIMIT = 10;

async function callXbl(path, env, init = {}) {
  if (!env.OPENXBL_API_KEY) {
    throw new SourceError("config", "Xbox est momentanément indisponible sur ce site, réessaie plus tard", 503);
  }
  const res = await fetch(API + path, {
    ...init,
    headers: {
      "X-Authorization": env.OPENXBL_API_KEY,
      Accept: "application/json",
      "Accept-Language": "fr-FR",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (res.status === 401) {
    console.error("OpenXBL : clé refusée (secret OPENXBL_API_KEY)");
    throw new SourceError("config", "Xbox est momentanément indisponible sur ce site, réessaie plus tard", 503);
  }
  if (res.status === 429) throw new SourceError("rate_limited", "Trop de recherches Xbox en ce moment, réessaie dans une heure", 429);
  if (res.status >= 500) throw new SourceError("upstream", "Les serveurs Xbox ne répondent pas, réessaie plus tard", 502);
  const raw = await res.json().catch(() => null);
  // OpenXBL enveloppe ses réponses : { content: {...}, code }
  const body = raw && typeof raw === "object" && "content" in raw ? raw.content : raw;
  return { status: res.status, body };
}

const XUID = /^\d{15,17}$/;
const GAMERTAG = /^[A-Za-z0-9 ]{1,15}(#\d{1,4})?$/;

function notFound() {
  return new SourceError("not_found", "Gamertag Xbox introuvable. Vérifie l'orthographe (avec le #1234 s'il en a un).", 404);
}

function toCandidate(p) {
  return {
    id: String(p.xuid),
    name: p.modernGamertag
      ? p.modernGamertag + (p.modernGamertagSuffix ? `#${p.modernGamertagSuffix}` : "")
      : p.gamertag || p.displayName,
    avatar: p.displayPicRaw || null,
    url: null,
    country: null,
    details: [p.realName, p.gamerScore && `${p.gamerScore} G`].filter(Boolean),
    gamesPublic: true,
    badge: "Xbox",
  };
}

async function searchPeople(query, env) {
  const { status, body } = await callXbl(`/search/${encodeURIComponent(query.trim())}`, env);
  if (status === 404) return [];
  if (status !== 200) throw new SourceError("upstream", "La recherche Xbox ne répond pas, réessaie plus tard", 502);
  return (body?.people || []).filter((p) => p?.xuid);
}

async function resolveAccount(user, env) {
  const value = user.trim();
  if (XUID.test(value)) {
    const { status, body } = await callXbl(`/account/${value}`, env);
    const settings = body?.profileUsers?.[0]?.settings || [];
    const get = (id) => settings.find((s) => s.id === id)?.value;
    if (status !== 200 || !get("Gamertag")) throw notFound();
    return { xuid: value, name: get("ModernGamertag") || get("Gamertag"), avatar: get("GameDisplayPicRaw") || null };
  }
  if (!GAMERTAG.test(value)) throw new SourceError("bad_user", "Gamertag Xbox invalide");

  const wanted = value.toLowerCase();
  const people = await searchPeople(value, env);
  const match =
    people.find((p) => toCandidate(p).name?.toLowerCase() === wanted) ||
    people.find((p) => [p.gamertag, p.modernGamertag].some((g) => g?.toLowerCase() === wanted.replace(/#\d+$/, "")));
  if (!match) throw notFound();
  const c = toCandidate(match);
  return { xuid: c.id, name: c.name, avatar: c.avatar };
}

// Les statistiques arrivent sous forme de listes { stats: [{ name, titleid, value }] }.
export function readMinutes(body) {
  const minutes = new Map();
  for (const list of body?.statlistscollection || []) {
    for (const s of list?.stats || []) {
      if (String(s?.name).toLowerCase() !== "minutesplayed") continue;
      const titleId = String(s.titleid ?? s.titleId ?? "");
      const value = Number(s.value);
      if (titleId && Number.isFinite(value) && value > 0) minutes.set(titleId, value);
    }
  }
  return minutes;
}

async function fetchPlaytime(user, env) {
  const account = await resolveAccount(user, env);

  const { status, body } = await callXbl(`/player/titleHistory/${account.xuid}`, env);
  if (status === 403) {
    throw new SourceError(
      "private",
      `L'historique de jeux de « ${account.name} » est privé. Sur xbox.com : Confidentialité → « Les autres peuvent voir ton historique de jeux et d'applications » → Tout le monde.`,
      403,
    );
  }
  if (status !== 200) throw new SourceError("upstream", "Xbox a renvoyé une réponse inattendue, réessaie plus tard", 502);

  const titles = (body?.titles || []).filter((t) => t?.titleId && (!t.type || t.type === "Game"));
  if (!titles.length) {
    throw new SourceError(
      "private",
      `Aucun jeu visible pour « ${account.name} ». Si ce compte a joué, son historique est privé : sur xbox.com, Confidentialité → historique de jeux → Tout le monde.`,
      403,
    );
  }

  const minutes = new Map();
  for (let i = 0; i < titles.length; i += STATS_BATCH) {
    const batch = titles.slice(i, i + STATS_BATCH);
    const res = await callXbl("/player/stats", env, {
      method: "POST",
      body: JSON.stringify({
        arrangebyfield: "xuid",
        xuids: [account.xuid],
        stats: batch.map((t) => ({ name: "MinutesPlayed", titleId: String(t.titleId) })),
      }),
    });
    if (res.status !== 200) throw new SourceError("upstream", "Xbox n'a pas renvoyé les temps de jeu, réessaie plus tard", 502);
    for (const [id, m] of readMinutes(res.body)) minutes.set(id, m);
  }

  if (minutes.size === 0) {
    throw new SourceError("no_playtime", `Xbox n'a renvoyé aucun temps de jeu pour « ${account.name} », réessaie plus tard`, 502);
  }

  const games = titles
    .map((t) => ({
      id: String(t.titleId),
      name: t.name,
      minutes: minutes.get(String(t.titleId)) || 0,
      icon: t.displayImage || null,
      cover: t.displayImage || null,
    }))
    .filter((g) => g.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);

  return { platform: "xbox", account: { id: account.xuid, name: account.name, avatar: account.avatar, url: null }, games };
}

async function search(query, env) {
  const results = (await searchPeople(query, env)).slice(0, SEARCH_LIMIT).map(toCandidate);
  return { total: results.length, results };
}

// Diagnostic temporaire : forme des réponses OpenXBL (code et noms de champs seulement).
const shape = (v, depth = 0) =>
  Array.isArray(v)
    ? [v.length, v.length ? shape(v[0], depth + 1) : null]
    : v && typeof v === "object" && depth < 4
      ? Object.fromEntries(Object.entries(v).slice(0, 25).map(([k, x]) => [k, shape(x, depth + 1)]))
      : typeof v;

async function debug(query, env) {
  const out = {};
  const search = await callXbl(`/search/${encodeURIComponent(query)}`, env).catch((e) => ({ status: e.status, body: e.message }));
  out.search = { status: search.status, shape: shape(search.body) };
  const xuid = search.body?.people?.[0]?.xuid;
  if (xuid) {
    const history = await callXbl(`/player/titleHistory/${xuid}`, env).catch((e) => ({ status: e.status, body: e.message }));
    out.titleHistory = { status: history.status, shape: shape(history.body) };
    const titleId = history.body?.titles?.[0]?.titleId;
    if (titleId) {
      const stats = await callXbl("/player/stats", env, {
        method: "POST",
        body: JSON.stringify({ arrangebyfield: "xuid", xuids: [xuid], stats: [{ name: "MinutesPlayed", titleId: String(titleId) }] }),
      }).catch((e) => ({ status: e.status, body: e.message }));
      out.stats = { status: stats.status, shape: shape(stats.body) };
    }
  }
  return out;
}

export default { fetchPlaytime, search, debug };
