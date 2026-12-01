// Tests de la source Fortnite avec un faux fortnite-api.com (aucun appel réseau).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";

const env = { ALLOWED_ORIGINS: "*", FORTNITE_API_KEY: "cle-test" };
let calls;

beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    assert.equal(u.hostname, "fortnite-api.com");
    assert.equal(init.headers.Authorization, "cle-test");
    assert.equal(u.searchParams.get("timeWindow"), "lifetime");
    const name = u.searchParams.get("name");
    const type = u.searchParams.get("accountType");
    calls.push(type);
    const reply = (status, body) => new Response(JSON.stringify(body), { status });
    const ok = (minutes, id = "abc123") =>
      reply(200, { status: 200, data: { account: { id, name }, stats: { all: { overall: { minutesPlayed: minutes, matches: 900 } } } } });

    if (name === "Ninja") return ok(150000);
    if (name === "Prive") return reply(403, { status: 403, error: "the requested account's stats are not public" });
    if (name === "ConsoleOnly" && type === "psn") return ok(600, "psn1");
    if (name === "Zero") return ok(0);
    return reply(404, { status: 404, error: "the requested account does not exist" });
  };
});

const get = (user) => handle(new Request(`https://relay.test/api/fortnite?user=${encodeURIComponent(user)}`), env);

test("pseudo Epic → minutes de Battle Royale", async () => {
  const res = await get("Ninja");
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data.account, { id: "abc123", name: "Ninja", avatar: null, url: null });
  assert.deepEqual(data.games, [{ id: "fortnite", name: "Fortnite", minutes: 150000, icon: null }]);
  assert.deepEqual(calls, ["epic"]);
});

test("compte console jamais relié à Epic → trouvé via PlayStation", async () => {
  const data = await (await get("ConsoleOnly")).json();
  assert.equal(data.account.id, "psn1");
  assert.deepEqual(calls, ["epic", "psn"]);
});

test("statistiques privées → message d'aide, sans essayer les consoles", async () => {
  const res = await get("Prive");
  assert.equal(res.status, 403);
  assert.equal((await res.json()).code, "private");
  assert.deepEqual(calls, ["epic"]);
});

test("introuvable partout → 404", async () => {
  assert.equal((await get("Personne")).status, 404);
  assert.deepEqual(calls, ["epic", "psn", "xbl"]);
});

test("compte sans partie → aucun jeu", async () => {
  assert.deepEqual((await (await get("Zero")).json()).games, []);
});

test("clé absente → indisponible", async () => {
  const res = await handle(new Request("https://relay.test/api/fortnite?user=Ninja"), { ALLOWED_ORIGINS: "*" });
  assert.equal(res.status, 503);
});
