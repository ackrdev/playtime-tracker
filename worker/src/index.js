// Relais Cloudflare Worker : reçoit /api/<source>?user=<pseudo>,
// interroge la plateforme avec la clé du site et renvoie un JSON normalisé :
// { platform, account: { id, name, avatar, url }, games: [{ id, name, minutes, icon }] }

import { SourceError } from "./errors.js";
import steam from "./sources/steam.js";

// Pour ajouter une plateforme : créer sources/<nom>.js et l'ajouter ici.
const SOURCES = { steam };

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
  const match = url.pathname.match(/^\/api\/([a-z0-9-]+)$/);
  if (url.pathname === "/" || url.pathname === "/api") {
    return json({ sources: Object.keys(SOURCES) }, 200, cors);
  }
  if (!match) return json({ error: "Route inconnue", code: "not_found" }, 404, cors);

  const source = SOURCES[match[1]];
  if (!source) return json({ error: `Source « ${match[1]} » non prise en charge`, code: "unknown_source" }, 404, cors);

  const user = (url.searchParams.get("user") || "").trim();
  if (!user || user.length > 200) return json({ error: "Pseudo manquant ou invalide", code: "bad_user" }, 400, cors);

  // Cache partagé par pseudo (indépendant de l'origine de la requête)
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(`https://cache.local/${match[1]}/${encodeURIComponent(user.toLowerCase())}`);
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return json(await hit.json(), 200, { ...cors, "X-Cache": "HIT" });
  }

  try {
    const data = await source.fetchPlaytime(user, env);
    if (cache) {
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
