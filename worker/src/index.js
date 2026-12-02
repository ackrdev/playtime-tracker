// Relais Cloudflare Worker : reçoit /api/<source>?user=<pseudo>,
// interroge la plateforme avec la clé du site et renvoie un JSON normalisé :
// { platform, account: { id, name, avatar, url }, games: [{ id, name, minutes, icon }] }

import { SourceError } from "./errors.js";
import { handleGenres } from "./genres.js";
import steam from "./sources/steam.js";
import overwatch from "./sources/overwatch.js";
import psn from "./sources/psn.js";
import xbox from "./sources/xbox.js";
import fortnite from "./sources/fortnite.js";

// Pour ajouter une plateforme : créer sources/<nom>.js et l'ajouter ici.
const SOURCES = { steam, overwatch, psn, xbox, fortnite };

const CACHE_SECONDS = 60 * 60; // 1 h : évite de dépasser les quotas des API

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "*").split(",").map((s) => s.trim());
  const allow = allowed.includes("*") || allowed.includes(origin) ? origin || "*" : allowed[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin",
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

export async function handle(request, env, ctx) {
  const cors = corsHeaders(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "GET") return json({ error: "Méthode non autorisée", code: "method" }, 405, cors);

  const url = new URL(request.url);
  // /api/<source>?user=…          → heures de jeu
  // /api/<source>/search?q=…      → comptes correspondant à un pseudo affiché (si la source le permet)
  const match = url.pathname.match(/^\/api\/([a-z0-9-]+)(\/search|\/friends)?$/);
  if (url.pathname === "/" || url.pathname === "/api") {
    return json({ sources: Object.keys(SOURCES) }, 200, cors);
  }
  // Diagnostic : quelles clés sont configurées (oui/non, jamais leur valeur).
  if (url.pathname === "/api/status") {
    const has = (name) => Boolean(env[name] && String(env[name]).trim());
    return json(
      {
        steam: has("STEAM_API_KEY"),
        psn: has("PSN_NPSSO"),
        xbox: has("OPENXBL_API_KEY"),
        fortnite: has("FORTNITE_API_KEY"),
        genres: has("RAWG_API_KEY") ? "rawg" : "steam",
      },
      200,
      cors,
    );
  }
  if (url.pathname === "/api/xbox/debug-account") {
    // Diagnostic temporaire : forme de la réponse OpenXBL /account/{xuid} (noms de champs seulement)
    const shape = (v, d = 0) => Array.isArray(v) ? [v.length, v.length ? shape(v[0], d + 1) : null] : v && typeof v === "object" && d < 4 ? Object.fromEntries(Object.entries(v).slice(0, 30).map(([k, x]) => [k, shape(x, d + 1)])) : typeof v;
    const res = await fetch(`https://xbl.io/api/v2/account/${url.searchParams.get("xuid")}`, { headers: { "X-Authorization": env.OPENXBL_API_KEY, Accept: "application/json" } });
    const body = await res.json().catch(() => null);
    const settings = (body?.content ?? body)?.profileUsers?.[0]?.settings?.map((x) => x.id);
    const c = body?.content ?? {};
    return json({ status: res.status, code: body?.code, limit: { current: c.currentRequests, max: c.maxRequests, period: c.periodInSeconds, type: c.limitType }, shape: shape(body), settingIds: settings }, 200, cors);
  }
  if (url.pathname === "/api/genres") {
    try {
      return json(await handleGenres(url, env, ctx), 200, cors);
    } catch (err) {
      if (err instanceof SourceError) return json({ error: err.message, code: err.code }, err.status, cors);
      console.error(err);
      return json({ error: "Erreur inattendue", code: "internal" }, 502, cors);
    }
  }
  if (!match) return json({ error: "Route inconnue", code: "not_found" }, 404, cors);

  const [, sourceName, sub] = match;
  const isSearch = sub === "/search";
  const isFriends = sub === "/friends";
  const source = SOURCES[sourceName];
  if (!source) return json({ error: `Source « ${sourceName} » non prise en charge`, code: "unknown_source" }, 404, cors);
  if (isSearch && !source.search) {
    return json({ error: "Recherche non disponible pour cette plateforme", code: "no_search" }, 404, cors);
  }
  if (isFriends && !source.friends) {
    return json({ error: "Liste d'amis non disponible pour cette plateforme", code: "no_friends" }, 404, cors);
  }

  const user = (url.searchParams.get(isSearch ? "q" : "user") || "").trim();
  if (!user || user.length > 200) return json({ error: "Pseudo manquant ou invalide", code: "bad_user" }, 400, cors);

  // Cache partagé par pseudo (indépendant de l'origine de la requête).
  // Pas de mise en minuscules : les BattleTag Overwatch sont sensibles à la casse.
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const kind = isSearch ? "search" : isFriends ? "friends" : "playtime";
  const cacheKey = new Request(`https://cache.local/${sourceName}/${kind}/${encodeURIComponent(user)}`);
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return json(await hit.json(), 200, { ...cors, "X-Cache": "HIT" });
  }

  try {
    const data = isSearch ? await source.search(user, env) : isFriends ? await source.friends(user, env) : await source.fetchPlaytime(user, env);
    // Réponse dégradée (recherche bloquée) : pas de cache, pour réessayer la vraie recherche au prochain appel.
    // Recherche vide : pas de cache non plus (une panne passagère ne doit pas bloquer le pseudo 1 h).
    if (cache && !data?.unavailable && !(isSearch && !data?.results?.length)) {
      const stored = new Response(JSON.stringify(data), {
        headers: { "Cache-Control": `max-age=${CACHE_SECONDS}` },
      });
      ctx?.waitUntil?.(cache.put(cacheKey, stored));
    }
    return json(data, 200, { ...cors, "X-Cache": "MISS" });
  } catch (err) {
    if (err instanceof SourceError) return json({ error: err.message, code: err.code }, err.status, cors);
    console.error(err);
    return json({ error: "Erreur inattendue en interrogeant la plateforme", code: "internal" }, 502, cors);
  }
}

export default { fetch: handle };
