// Tests de la source PlayStation avec un faux serveur Sony (aucun appel réseau).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";
import { durationToMinutes, resetTokenForTests } from "../src/sources/psn.js";

const env = { ALLOWED_ORIGINS: "*", PSN_NPSSO: "npsso-test" };
let calls;
let tokenValid;

const title = (conceptId, name, duration, titleId) => ({
  titleId,
  name,
  localizedName: name,
  imageUrl: `https://img/${titleId}.png`,
  playDuration: duration,
  concept: { id: conceptId, name },
});

beforeEach(() => {
  calls = [];
  tokenValid = true;
  resetTokenForTests();
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    calls.push(u.hostname + u.pathname);
    const reply = (status, body, headers) => new Response(JSON.stringify(body), { status, headers });

    if (u.pathname.endsWith("/oauth/authorize")) {
      assert.equal(init.headers.Cookie, `npsso=${env.PSN_NPSSO}`);
      if (env.PSN_NPSSO === "expire") return reply(302, {}, { location: "com.scee.psxandroid.scecompcall://redirect/?error=login_required" });
      return reply(302, {}, { location: "com.scee.psxandroid.scecompcall://redirect/?code=v3.ABC&cid=x" });
    }
    if (u.pathname.endsWith("/oauth/token")) {
      assert.equal(new URLSearchParams(String(init.body)).get("code"), "v3.ABC");
      return reply(200, { access_token: "acc", expires_in: 3600 });
    }

    assert.equal(init.headers.Authorization, "Bearer acc");
    if (!tokenValid) {
      tokenValid = true;
      return reply(401, { error: { message: "expired" } });
    }
    if (u.hostname === "us-prof.np.community.playstation.net") {
      const id = decodeURIComponent(u.pathname.split("/")[4]);
      if (id === "Inconnu") return reply(404, { error: { code: 2105356 } });
      const accountId = id === "Prive" ? "7532133963785390222" : "7532133963785390111";
      return reply(200, { profile: { onlineId: id, accountId, avatarUrls: [{ avatarUrl: "https://img/av.png" }] } });
    }
    if (u.pathname.startsWith("/api/userProfile/v1/internal/users/7532133963785390111/profiles")) {
      return reply(200, { onlineId: "Joueur", avatars: [{ size: "m", url: "https://img/m.png" }] });
    }
    if (u.pathname === "/api/gamelist/v2/users/7532133963785390222/titles") return reply(403, { error: { code: 2240526 } });
    if (u.pathname === "/api/gamelist/v2/users/7532133963785390111/titles") {
      return reply(200, {
        totalItemCount: 4,
        titles: [
          title(10, "Gran Turismo 7", "PT100H30M", "PPSA1"),
          title(20, "Rocket League", "PT2H", "CUSA1"),
          title(10, "Gran Turismo 7", "PT10H", "CUSA2"), // version PS4 du même jeu
          title(30, "Jamais lancé", "PT0S", "CUSA3"),
        ],
      });
    }
    if (u.pathname === "/api/search/v1/universalSearch") {
      assert.equal(JSON.parse(init.body).searchTerm, "Joueur");
      return reply(200, {
        domainResponses: [
          {
            totalResultCount: 1,
            results: [{ socialMetadata: { accountId: "7532133963785390111", onlineId: "Joueur", country: "fr", isPsPlus: true, avatarUrl: "https://img/s.png" } }],
          },
        ],
      });
    }
    throw new Error("URL inattendue " + url);
  };
});

const get = (path) => handle(new Request("https://relay.test" + path), env);

test("durées ISO 8601 converties en minutes", () => {
  assert.equal(durationToMinutes("PT228H56M33S"), 228 * 60 + 57);
  assert.equal(durationToMinutes("P1DT2H"), 26 * 60);
  assert.equal(durationToMinutes("PT0S"), 0);
  assert.equal(durationToMinutes(undefined), 0);
});

test("ID en ligne → heures par jeu, versions PS4/PS5 regroupées", async () => {
  const res = await get("/api/psn?user=Joueur");
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.platform, "psn");
  assert.deepEqual(data.account, { id: "7532133963785390111", name: "Joueur", avatar: "https://img/av.png", url: null });
  assert.deepEqual(
    data.games.map((g) => [g.name, g.minutes]),
    [["Gran Turismo 7", 6630], ["Rocket League", 120]],
  );
});

test("identifiant de compte issu de la recherche accepté directement", async () => {
  const data = await (await get("/api/psn?user=7532133963785390111")).json();
  assert.equal(data.account.name, "Joueur");
  assert.equal(data.account.avatar, "https://img/m.png");
});

test("jeux privés → message d'aide", async () => {
  const res = await get("/api/psn?user=Prive");
  assert.equal(res.status, 403);
  assert.equal((await res.json()).code, "private");
});

test("ID introuvable → 404", async () => {
  const res = await get("/api/psn?user=Inconnu");
  assert.equal(res.status, 404);
});

test("recherche par pseudo", async () => {
  const data = await (await get("/api/psn/search?q=Joueur")).json();
  assert.equal(data.results.length, 1);
  assert.equal(data.results[0].id, "7532133963785390111");
  assert.equal(data.results[0].country, "FR");
  assert.equal(data.results[0].badge, "PS Plus");
});

test("jeton d'accès réutilisé puis renouvelé après un 401", async () => {
  await get("/api/psn?user=Joueur");
  const logins = () => calls.filter((c) => c.endsWith("/oauth/authorize")).length;
  assert.equal(logins(), 1);
  await get("/api/psn?user=7532133963785390111");
  assert.equal(logins(), 1);
  tokenValid = false;
  const res = await get("/api/psn?user=Joueur");
  assert.equal(res.status, 200);
  assert.equal(logins(), 2);
});

test("NPSSO expiré ou absent → plateforme indisponible, sans détail technique", async () => {
  const original = env.PSN_NPSSO;
  try {
    env.PSN_NPSSO = "expire";
    let res = await get("/api/psn?user=Joueur");
    assert.equal(res.status, 503);
    delete env.PSN_NPSSO;
    res = await get("/api/psn?user=Joueur");
    assert.equal(res.status, 503);
  } finally {
    env.PSN_NPSSO = original;
  }
});
