// Tests de la route /api/genres avec un faux RAWG (aucun appel réseau).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";
import { normalize, lookupDb, mapSteamGenres } from "../src/genres.js";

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
      "Pentiment": [{ name: "Pentiment", genres: [{ slug: "action", name: "Action" }, { slug: "role-playing-games-rpg", name: "RPG" }] }],
      "Chants of Sennaar™": [{ name: "Chants of Sennaar", genres: [{ slug: "indie", name: "Indie" }, { slug: "nouveau", name: "Nouveau genre" }] }],
      "Jeu Obscur": [{ name: "Un tout autre jeu", genres: [{ slug: "action", name: "Action" }] }],
    };
    return reply(200, { results: db[q] || [] });
  };
});

const get = (qs) => handle(new Request("https://relay.test/api/genres?" + qs), env);

test("noms normalisés (accents, symboles, casse)", () => {
  assert.equal(normalize("Pokémon™ Épée"), "pokemonepee");
});

test("RAWG : genres traduits, jeu introuvable ou ambigu → aucun genre", async () => {
  const res = await get("g=Pentiment&g=Chants%20of%20Sennaar%E2%84%A2&g=Jeu%20Obscur&g=Panne&g=Elden%20Ring");
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).genres, {
    Pentiment: ["Action", "RPG"],
    "Chants of Sennaar™": ["Indépendant", "Nouveau genre"],
    "Jeu Obscur": [],
    Panne: [],
    "Elden Ring": ["RPG", "Action"], // base intégrée, sans appel à RAWG
  });
  assert.ok(!searched.includes("Elden Ring"));
});

test("trop de jeux ou aucun → 400", async () => {
  const many = Array.from({ length: 11 }, (_, i) => `g=Jeu${i}`).join("&");
  assert.equal((await get(many)).status, 400);
  assert.equal((await get("")).status, 400);
});

test("sans clé RAWG → boutique Steam, catégories hors genre ignorées", async () => {
  const seen = [];
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    assert.equal(u.hostname, "store.steampowered.com");
    seen.push(u.pathname);
    const reply = (status, body) => new Response(JSON.stringify(body), { status });
    if (u.pathname === "/api/storesearch/") {
      const term = u.searchParams.get("term");
      if (term === "Inconnu") return reply(200, { total: 0, items: [] });
      if (term === "Bloqué") return reply(429, {});
      return reply(200, { total: 2, items: [{ type: "app", name: "PENTIMENT™", id: 1245620 }, { type: "app", name: "Autre", id: 1 }] });
    }
    if (u.pathname === "/api/appdetails") {
      assert.equal(u.searchParams.get("appids"), "1245620");
      return reply(200, {
        1245620: { success: true, data: { genres: [{ id: "23", description: "Indépendant" }, { id: "3", description: "RPG" }, { id: "37", description: "Free to Play" }] } },
      });
    }
    throw new Error("URL inattendue " + url);
  };
  const res = await handle(new Request("https://relay.test/api/genres?g=Pentiment&g=Inconnu&g=Bloqu%C3%A9"), { ALLOWED_ORIGINS: "*" });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).genres, { Pentiment: ["RPG"], Inconnu: [], "Bloqué": [] });
});

test("base intégrée : séries par préfixe, plus long préfixe gagnant, noms courts stricts", () => {
  assert.deepEqual(lookupDb("Call of Duty®: Modern Warfare® III"), ["Tir"]);
  assert.deepEqual(lookupDb("Call of Duty: Warzone"), ["Battle royale", "Tir"]);
  assert.deepEqual(lookupDb("Pokémon UNITE"), ["MOBA"]);
  assert.deepEqual(lookupDb("Metroid Dread"), ["Plateforme", "Action"]);
  assert.deepEqual(lookupDb("The Last of Us™ Part I"), lookupDb("Last of Us Part II"));
  assert.deepEqual(lookupDb("GTA V"), ["Action", "Aventure"]);
  assert.deepEqual(lookupDb("NHL® 24"), ["Sport"]);
  assert.equal(lookupDb("Arkhangel"), null); // « ARK » ne couvre que ARK et ses suites numérotées
  assert.equal(lookupDb("Jeu inconnu"), null);
});

test("genres Steam ramenés aux catégories du site", () => {
  assert.deepEqual(mapSteamGenres(["Indépendant", "Action", "Aventure"]), ["Action", "Aventure"]);
  assert.deepEqual(mapSteamGenres(["Massivement multijoueur", "RPG"]), ["MMO", "RPG"]);
  assert.deepEqual(mapSteamGenres(["Indépendant"]), ["Indépendant"]);
});

test("suggestions : genre préféré, hors jeux joués, gratuits et Nintendo", async () => {
  const res = await handle(new Request("https://relay.test/api/suggest?genre=RPG&n=12&played=Elden%20Ring&played=The%20Witcher%203"), { ALLOWED_ORIGINS: "*" });
  const data = await res.json();
  assert.equal(data.genre, "RPG");
  assert.ok(data.results.length > 0 && data.results.length <= 12);
  assert.ok(!data.results.includes("Elden Ring"));
  assert.ok(!data.results.some((n) => /witcher/i.test(n)));
  assert.ok(!data.results.some((n) => /pok[eé]mon|zelda/i.test(n)));
  assert.equal((await handle(new Request("https://relay.test/api/suggest"), { ALLOWED_ORIGINS: "*" })).status, 400);
});
