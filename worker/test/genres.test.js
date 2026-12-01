// Tests de la route /api/genres avec un faux RAWG (aucun appel réseau).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";
import { normalize } from "../src/genres.js";

const env = { ALLOWED_ORIGINS: "*", RAWG_API_KEY: "cle-test" };
let searched;

beforeEach(() => {
  searched = [];
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    assert.equal(u.hostname, "api.rawg.io");
    assert.equal(u.searchParams.get("key"), "cle-test");
    const q = u.searchParams.get("search");
    searched.push(q);
    const reply = (status, body) => new Response(JSON.stringify(body), { status });
    if (q === "Panne") return reply(500, {});
    const db = {
      "Elden Ring": [{ name: "Elden Ring", genres: [{ slug: "action", name: "Action" }, { slug: "role-playing-games-rpg", name: "RPG" }] }],
      "Hades™": [{ name: "Hades", genres: [{ slug: "indie", name: "Indie" }, { slug: "nouveau", name: "Nouveau genre" }] }],
      "Jeu Obscur": [{ name: "Un tout autre jeu", genres: [{ slug: "action", name: "Action" }] }],
    };
    return reply(200, { results: db[q] || [] });
  };
});

const get = (qs) => handle(new Request("https://relay.test/api/genres?" + qs), env);

test("noms normalisés (accents, symboles, casse)", () => {
  assert.equal(normalize("Pokémon™ Épée"), "pokemonepee");
});

test("genres traduits en français, jeu introuvable ou ambigu → aucun genre", async () => {
  const res = await get("g=Elden%20Ring&g=Hades%E2%84%A2&g=Jeu%20Obscur&g=Panne");
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).genres, {
    "Elden Ring": ["Action", "RPG"],
    "Hades™": ["Indépendant", "Nouveau genre"],
    "Jeu Obscur": [],
    Panne: [],
  });
});

test("trop de jeux ou aucun → 400", async () => {
  const many = Array.from({ length: 16 }, (_, i) => `g=Jeu${i}`).join("&");
  assert.equal((await get(many)).status, 400);
  assert.equal((await get("")).status, 400);
});

test("clé absente → 503", async () => {
  const res = await handle(new Request("https://relay.test/api/genres?g=Elden%20Ring"), { ALLOWED_ORIGINS: "*" });
  assert.equal(res.status, 503);
});
