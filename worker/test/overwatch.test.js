// Tests de la source Overwatch avec un faux OverFast (aucun appel réseau).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";
import { toPlayerId } from "../src/sources/overwatch.js";

const env = { ALLOWED_ORIGINS: "*" };
const BLIZZ_ID = "c257a281ba74d6fcb8a627a3|ded11631072454d727c8b64696e0bdc7";
const requested = [];

beforeEach(() => {
  requested.length = 0;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    assert.equal(u.hostname, "overfast-api.tekrop.fr");
    requested.push(u.pathname + u.search);
    const reply = (status, body) => new Response(JSON.stringify(body), { status });
    const path = decodeURIComponent(u.pathname);

    if (path === "/players") {
      return reply(200, {
        total: 2,
        results: [
          { player_id: encodeURIComponent(BLIZZ_ID), name: "Pinkie", avatar: "https://img/a.png", title: "Bad Apple", is_public: true },
          { player_id: "Pinkie-2222", name: "Pinkie", avatar: null, title: null, is_public: false },
        ],
      });
    }
    const m = path.match(/^\/players\/(.+?)\/(summary|stats\/summary)$/);
    if (!m) throw new Error("URL inattendue " + url);
    const [, id, kind] = m;
    if (id === "Inconnu-1") return reply(404, { error: { error: "Player not found" } });
    if (kind === "summary") return reply(200, { username: id === "Prive-1" ? "Prive" : "Pinkie", avatar: "https://img/a.png" });
    if (id === "Prive-1") return reply(200, {});
    return reply(200, { general: { time_played: 2230134, games_played: 4484 } });
  };
});

const get = (path) => handle(new Request("https://relay.test" + path), env);

test("BattleTag → conversion # en -", () => {
  assert.equal(toPlayerId("Pinkie#21234"), "Pinkie-21234");
  assert.equal(toPlayerId(encodeURIComponent(BLIZZ_ID)), BLIZZ_ID);
  assert.equal(toPlayerId("100%"), "100%");
});

test("BattleTag → temps de jeu total en minutes", async () => {
  const res = await get("/api/overwatch?user=" + encodeURIComponent("Pinkie#21234"));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.platform, "overwatch");
  assert.equal(data.account.name, "Pinkie");
  assert.deepEqual(data.games.map((g) => [g.name, g.minutes]), [["Overwatch 2", 37169]]);
  assert.ok(requested.every((r) => r.includes("Pinkie-21234")));
});

test("identifiant Blizzard issu de la recherche accepté", async () => {
  const res = await get("/api/overwatch?user=" + encodeURIComponent(BLIZZ_ID));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).account.id, BLIZZ_ID);
});

test("profil privé → 403 avec explication", async () => {
  const res = await get("/api/overwatch?user=" + encodeURIComponent("Prive#1"));
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.code, "private");
  assert.match(body.error, /Visibilité du profil/);
});

test("profil introuvable → 404", async () => {
  const res = await get("/api/overwatch?user=" + encodeURIComponent("Inconnu#1"));
  assert.equal(res.status, 404);
});

test("recherche par pseudo → comptes avec titre et visibilité", async () => {
  const res = await get("/api/overwatch/search?q=Pinkie");
  const data = await res.json();
  assert.equal(data.total, 2);
  assert.deepEqual(
    data.results.map((r) => [r.id, r.gamesPublic, r.details]),
    [
      [BLIZZ_ID, true, ["Titre : Bad Apple"]],
      ["Pinkie-2222", false, []],
    ],
  );
});
