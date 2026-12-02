// Tests de la source Xbox avec un faux OpenXBL (aucun appel réseau).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";
import { readMinutes } from "../src/sources/xbox.js";

const env = { ALLOWED_ORIGINS: "*", OPENXBL_API_KEY: "cle-test" };
const XUID = "2533274812345678";
const PRIVE = "2533274800000000";
let statsBodies;

beforeEach(() => {
  statsBodies = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    assert.equal(u.hostname, "xbl.io");
    assert.equal(init.headers["X-Authorization"], "cle-test");
    const reply = (status, body) => new Response(JSON.stringify(body), { status });
    const path = decodeURIComponent(u.pathname.replace("/api/v2", ""));

    if (path.startsWith("/search/")) {
      const q = path.slice(8);
      if (q === "Inconnu") return reply(200, { people: [] });
      return reply(200, {
        people: [
          { xuid: XUID, gamertag: "Major Nelson", modernGamertag: "Major Nelson", modernGamertagSuffix: "", displayPicRaw: "https://img/a.png", gamerScore: "12345" },
          { xuid: PRIVE, gamertag: "Prive", displayPicRaw: null },
        ],
      });
    }
    if (path === `/account/${XUID}`) {
      return reply(200, { profileUsers: [{ id: XUID, settings: [{ id: "Gamertag", value: "Major Nelson" }, { id: "GameDisplayPicRaw", value: "https://img/b.png" }] }] });
    }
    if (path === `/player/titleHistory/${PRIVE}`) return reply(200, { xuid: PRIVE, titles: [] });
    if (path === `/player/titleHistory/${XUID}`) {
      return reply(200, {
        xuid: XUID,
        titles: [
          { titleId: "1", name: "Halo Infinite", displayImage: "https://img/halo.png", type: "Game" },
          { titleId: "2", name: "Forza Horizon 5", displayImage: null, type: "Game" },
          { titleId: "3", name: "Netflix", type: "App" },
          { titleId: "4", name: "Jamais joué", type: "Game" },
        ],
      });
    }
    if (path === "/player/stats") {
      assert.equal(init.method, "POST");
      const body = JSON.parse(init.body);
      statsBodies.push(body);
      return reply(200, {
        groups: [],
        statlistscollection: [
          {
            arrangebyfield: "xuid",
            xuid: XUID,
            stats: [
              { name: "MinutesPlayed", titleid: "1", value: "6000", type: "Integer" },
              { name: "MinutesPlayed", titleid: "2", value: "90", type: "Integer" },
              { name: "MinutesPlayed", titleid: "4", type: "Integer" },
            ],
          },
        ],
      });
    }
    throw new Error("URL inattendue " + url);
  };
});

const get = (path) => handle(new Request("https://relay.test" + path), env);

test("lecture des statistiques MinutesPlayed", () => {
  const m = readMinutes({ statlistscollection: [{ stats: [{ name: "MinutesPlayed", titleid: "9", value: "42" }, { name: "Autre", titleid: "8", value: "1" }] }] });
  assert.deepEqual([...m], [["9", 42]]);
  assert.equal(readMinutes(null).size, 0);
});

test("gamertag → heures par jeu, applications ignorées", async () => {
  const res = await get("/api/xbox?user=Major%20Nelson");
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data.account, { id: XUID, name: "Major Nelson", avatar: "https://img/a.png", url: null });
  assert.deepEqual(data.games.map((g) => [g.name, g.minutes]), [["Halo Infinite", 6000], ["Forza Horizon 5", 90]]);
  assert.deepEqual(statsBodies[0].stats.map((s) => s.titleId), ["1", "2", "4"]);
  assert.deepEqual(statsBodies[0].xuids, [XUID]);
});

test("XUID issu de la recherche accepté directement", async () => {
  const data = await (await get(`/api/xbox?user=${XUID}`)).json();
  assert.equal(data.account.name, "Major Nelson");
});

test("historique vide ou privé → message d'aide", async () => {
  const res = await get(`/api/xbox?user=Prive`);
  assert.equal(res.status, 403);
  assert.equal((await res.json()).code, "private");
});

test("gamertag introuvable → 404", async () => {
  assert.equal((await get("/api/xbox?user=Inconnu")).status, 404);
});

test("recherche par gamertag", async () => {
  const data = await (await get("/api/xbox/search?q=Major")).json();
  assert.equal(data.results.length, 2);
  assert.equal(data.results[0].id, XUID);
  assert.deepEqual(data.results[0].details, ["12345 G"]);
});

test("clé absente → plateforme indisponible", async () => {
  const res = await handle(new Request("https://relay.test/api/xbox?user=Major%20Nelson"), { ALLOWED_ORIGINS: "*" });
  assert.equal(res.status, 503);
});

test("quota OpenXBL dépassé (réponse 200 décrivant la limite) → 429 et non « introuvable »", async () => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ content: { version: 1, currentRequests: 151, maxRequests: 150, periodInSeconds: 3600, limitType: "Rate" }, code: 200 }), { status: 200 });
  const res = await get(`/api/xbox?user=${XUID}`);
  assert.equal(res.status, 429);
  assert.equal((await res.json()).code, "rate_limited");
});
