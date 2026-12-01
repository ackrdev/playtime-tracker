// Tests du relais avec un faux Steam (aucun appel réseau, aucune clé nécessaire).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";
import { friendCodeToSteamId } from "../src/sources/steam.js";

const env = { STEAM_API_KEY: "test-key", ALLOWED_ORIGINS: "http://localhost:8080" };
const ID = "76561197960287930";
const PRIVATE_ID = "76561198003413002"; // = 76561197960265728 + 43147274
let privateProfile = false;

// Extrait réel (simplifié) de la recherche de la communauté Steam
const SEARCH_HTML = `
<div class="search_row" data-panel="{}" role="button" >
  <div class="mediumHolder_default" data-miniprofile="43147274" style="float:left;"><div class="avatarMedium"><a href="https://steamcommunity.com/profiles/76561198003413002"><img src="https://avatars.example/a.jpg"></a></div></div>
  <div class="searchPersonaInfo">
    <a class="searchPersonaName" href="https://steamcommunity.com/profiles/76561198003413002">D&#233;cks &amp; Co</a><br />
    Honolulu, United States&nbsp;<img src="https://community.example/countryflags/us.gif" />
  </div>
</div>
<div class="search_row" data-panel="{}" role="button" >
  <div class="mediumHolder_default" data-miniprofile="22202" style="float:left;"><div class="avatarMedium"><a href="https://steamcommunity.com/id/gaben"><img src="https://avatars.example/b.jpg"></a></div></div>
  <div class="searchPersonaInfo"><a class="searchPersonaName" href="https://steamcommunity.com/id/gaben">Gabe</a><br /></div>
</div>`;

beforeEach(() => {
  privateProfile = false;
  globalThis.fetch = async (url, init) => {
    const u = new URL(url);
    if (u.hostname === "steamcommunity.com") {
      assert.equal(init.headers.Cookie, `sessionid=${u.searchParams.get("sessionid")}`);
      return new Response(JSON.stringify({ success: 1, search_result_count: 2, html: SEARCH_HTML }), { status: 200 });
    }
    assert.equal(u.searchParams.get("key"), "test-key");
    const body = (() => {
      if (u.pathname.includes("ResolveVanityURL")) {
        return u.searchParams.get("vanityurl") === "gaben"
          ? { response: { success: 1, steamid: ID } }
          : { response: { success: 42 } };
      }
      if (u.pathname.includes("GetFriendList")) {
        return { friendslist: { friends: [{ steamid: PRIVATE_ID, relationship: "friend" }, { steamid: "76561197960287930", relationship: "friend" }] } };
      }
      if (u.pathname.includes("GetPlayerSummaries")) {
        const ids = u.searchParams.get("steamids").split(",");
        return {
          response: {
            players: ids.map((steamid) =>
              steamid === PRIVATE_ID
                ? { steamid, personaname: "Privé", communityvisibilitystate: 1 }
                : { steamid, personaname: "Gabe", profileurl: "https://steamcommunity.com/id/gaben/", communityvisibilitystate: 3, timecreated: 1063407589, loccountrycode: "US" },
            ),
          },
        };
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

test("recherche par pseudo affiché → comptes distinctifs", async () => {
  const res = await get("/api/steam/search?q=" + encodeURIComponent("gabe"));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.total, 2);
  assert.deepEqual(
    data.results.map((r) => [r.id, r.name, r.gamesPublic, r.gameCount]),
    [
      [PRIVATE_ID, "Privé", false, null],
      ["76561197960287930", "Gabe", true, 3],
    ],
  );
  assert.equal(data.results[1].createdYear, 2003);
  assert.equal(data.results[1].country, "US");
});

test("recherche avec une URL de profil → le compte exact", async () => {
  const res = await get("/api/steam/search?q=" + encodeURIComponent("https://steamcommunity.com/id/gaben"));
  const data = await res.json();
  assert.deepEqual(data.results.map((r) => r.id), [ID]);
});

test("recherche Steam bloquée → compte proposé par nom d'URL, marqué indisponible", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    new URL(url).hostname === "steamcommunity.com" ? new Response("", { status: 429 }) : realFetch(url, init);
  let res = await get("/api/steam/search?q=gaben");
  assert.equal(res.status, 200);
  let data = await res.json();
  assert.equal(data.unavailable, true);
  assert.deepEqual(data.results.map((r) => r.id), [ID]);

  // Pseudo qui n'est pas un nom d'URL : aucune proposition, mais toujours signalé
  res = await get("/api/steam/search?q=inconnu");
  data = await res.json();
  assert.deepEqual(data, { total: 0, results: [], unavailable: true });
});

test("recherche Steam en panne (réponse illisible) → même repli", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    new URL(url).hostname === "steamcommunity.com" ? new Response("<html>", { status: 200 }) : realFetch(url, init);
  const data = await (await get("/api/steam/search?q=gabe")).json();
  assert.equal(data.unavailable, true);
});

test("code ami Steam → compte exact, sans recherche", async () => {
  // 22202 = identifiant de compte de Gabe (76561197960287930)
  const searched = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = new URL(url);
    searched.push(u.hostname + u.pathname);
    return realFetch(url, init);
  };
  const data = await (await get("/api/steam?user=22202")).json();
  assert.equal(data.account.id, "76561197960287930");
  const found = await (await get("/api/steam/search?q=22202")).json();
  assert.deepEqual(found.results.map((r) => r.id), ["76561197960287930"]);
  assert.ok(!searched.some((u) => u.includes("steamcommunity.com") || u.includes("ResolveVanityURL")));
});

test("source inconnue et pseudo manquant", async () => {
  assert.equal((await get("/api/epic?user=x")).status, 404);
  assert.equal((await get("/api/steam")).status, 400);
});

test("code ami sans compte → aucun résultat", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    new URL(url).pathname.includes("GetPlayerSummaries") ? new Response(JSON.stringify({ response: { players: [] } })) : realFetch(url, init);
  assert.deepEqual(await (await get("/api/steam/search?q=1234567")).json(), { total: 0, results: [] });
  assert.equal((await get("/api/steam?user=1234567")).status, 404);
});

test("amis Steam : liste triée par pseudo, liste privée → 403", async () => {
  const data = await (await get("/api/steam/friends?user=" + ID)).json();
  assert.deepEqual(data.results.map((f) => f.name), ["Gabe", "Privé"]);
  assert.equal(data.results[0].profilePublic, true);

  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    new URL(url).pathname.includes("GetFriendList") ? new Response("", { status: 401 }) : realFetch(url, init);
  const res = await get("/api/steam/friends?user=4294967000");
  assert.equal(res.status, 403);
  assert.equal((await res.json()).code, "private");
});

test("conversion du code ami", () => {
  assert.equal(friendCodeToSteamId("22202"), "76561197960287930");
  assert.equal(friendCodeToSteamId("0"), null);
  assert.equal(friendCodeToSteamId("9999999999"), null);
});
