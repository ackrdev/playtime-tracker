// Tests du relais avec un faux Steam (aucun appel réseau, aucune clé nécessaire).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";

const env = { STEAM_API_KEY: "test-key", ALLOWED_ORIGINS: "http://localhost:8080" };
const ID = "76561197960287930";
let privateProfile = false;

beforeEach(() => {
  privateProfile = false;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    assert.equal(u.searchParams.get("key"), "test-key");
    const body = (() => {
      if (u.pathname.includes("ResolveVanityURL")) {
        return u.searchParams.get("vanityurl") === "gaben"
          ? { response: { success: 1, steamid: ID } }
          : { response: { success: 42 } };
      }
      if (u.pathname.includes("GetPlayerSummaries")) {
        return { response: { players: [{ personaname: "Gabe", profileurl: "https://steamcommunity.com/id/gaben/" }] } };
      }
      if (u.pathname.includes("GetOwnedGames")) {
        return privateProfile
          ? { response: {} }
          : {
              response: {
                game_count: 3,
                games: [
                  { appid: 10, name: "Counter-Strike", playtime_forever: 600, img_icon_url: "abc" },
                  { appid: 20, name: "Jamais lancé", playtime_forever: 0 },
                  { appid: 30, name: "Portal", playtime_forever: 1200 },
                ],
              },
            };
      }
      throw new Error("URL inattendue " + url);
    })();
    return new Response(JSON.stringify(body), { status: 200 });
  };
});

const get = (path) =>
  handle(new Request("https://relay.test" + path, { headers: { Origin: "http://localhost:8080" } }), env);

test("pseudo → jeux joués triés, en minutes", async () => {
  const res = await get("/api/steam?user=gaben");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "http://localhost:8080");
  const data = await res.json();
  assert.equal(data.platform, "steam");
  assert.equal(data.account.id, ID);
  assert.equal(data.account.name, "Gabe");
  assert.deepEqual(data.games.map((g) => [g.name, g.minutes]), [["Portal", 1200], ["Counter-Strike", 600]]);
});

test("URL de profil et SteamID64 acceptés", async () => {
  for (const user of [ID, `https://steamcommunity.com/profiles/${ID}/`, "https://steamcommunity.com/id/gaben"]) {
    const res = await get("/api/steam?user=" + encodeURIComponent(user));
    assert.equal(res.status, 200, user);
  }
});

test("pseudo introuvable → 404 lisible", async () => {
  const res = await get("/api/steam?user=inconnu");
  assert.equal(res.status, 404);
  assert.equal((await res.json()).code, "not_found");
});

test("profil privé → 403 avec explication", async () => {
  privateProfile = true;
  const res = await get("/api/steam?user=gaben");
  assert.equal(res.status, 403);
  assert.equal((await res.json()).code, "private");
});

test("source inconnue et pseudo manquant", async () => {
  assert.equal((await get("/api/epic?user=x")).status, 404);
  assert.equal((await get("/api/steam")).status, 400);
});
