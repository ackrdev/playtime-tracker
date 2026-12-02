import { RELAY_URL, PLATFORMS, DONATE_URL, AFFILIATE, WRAPPED } from "./config.js?v=__VERSION__";
import { platformIcon, glyphIcon, GLYPH_NAMES, PLATFORM_ICON_IDS } from "./icons.js?v=__VERSION__";
import { openRecap } from "./recap.js?v=__VERSION__";
import { t, pt, genre, relayError, applyStatic, switchLanguage, LANG, LOCALE } from "./i18n.js?v=__VERSION__";

// Comptes et résultats des deux joueurs (comparaison)
let myAccounts = [];
let friendAccounts = [];
let myData = null;
let friendData = null;

// Dernier résultat affiché, pour le récap en image
const recapData = { total: 0, byPlatform: [], byGame: [], genres: [] };

const $ = (sel) => document.querySelector(sel);
const platformById = Object.fromEntries(PLATFORMS.map((p) => [p.id, p]));
const DEMO = new URLSearchParams(location.search).has("demo");
const GAMES_SHOWN = 50;

const hours = (minutes) => Math.round(minutes / 60);
const fmt = (n) => n.toLocaleString(LOCALE);

// ---------- Formulaire ----------

function addRow(platform = "steam", user = "", list = $("#accounts")) {
  const row = $("#account-row").content.firstElementChild.cloneNode(true);
  applyStatic(row);
  const select = row.querySelector("select");
  for (const p of PLATFORMS) {
    const opt = new Option(p.available ? p.label : t("form.soon", p.label), p.id);
    opt.disabled = !p.available;
    select.add(opt);
  }
  select.value = platformById[platform]?.available ? platform : "steam";
  const input = row.querySelector("input");
  input.value = user;
  const sync = () => {
    const p = platformById[select.value];
    input.placeholder = pt(p.id, "placeholder") || "";
    row.querySelector(".pf-icon")?.remove();
    row.querySelector(".select-wrap").prepend(platformIcon(p.id));
    clearSelection(row);
  };
  select.addEventListener("change", sync);
  // Modifier le pseudo annule le compte choisi dans la liste.
  input.addEventListener("input", () => clearSelection(row));
  row.querySelector(".remove").addEventListener("click", () => {
    row.remove();
    if (!list.children.length) addRow("steam", "", list);
  });
  sync();
  list.append(row);
  return input;
}

function readAccounts(list = $("#accounts")) {
  return [...list.querySelectorAll(".account-row")]
    .map((row) => ({
      row,
      platform: row.querySelector("select").value,
      // Compte choisi dans la liste → identifiant exact ; sinon ce qui a été tapé.
      user: row.dataset.id || row.querySelector("input").value.trim(),
    }))
    .filter((a) => a.user);
}

// ---------- Choix du compte quand le pseudo est ambigu ----------

const regionName = (() => {
  try {
    const names = new Intl.DisplayNames([LANG], { type: "region" });
    return (code) => (code ? names.of(code) : null);
  } catch {
    return (code) => code;
  }
})();

function clearSelection(row) {
  delete row.dataset.id;
  delete row.dataset.noSearch;
  const p = platformById[row.querySelector("select").value];
  row.querySelector(".help").textContent = pt(p.id, "help") || "";
  hidePicker(row);
}

function hidePicker(row) {
  const picker = row.querySelector(".picker");
  picker.hidden = true;
  picker.replaceChildren();
}

function selectAccount(row, account) {
  row.dataset.id = account.id;
  const input = row.querySelector("input");
  input.value = account.name;
  const help = row.querySelector(".help");
  help.replaceChildren();
  if (account.avatar) {
    const img = document.createElement("img");
    img.src = account.avatar;
    img.alt = "";
    img.className = "mini-avatar";
    help.append(img);
  }
  help.append(t("account.selected", account.name));
  if (account.url) {
    const link = document.createElement("a");
    link.href = account.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = t("account.profile");
    help.append(" · ", link);
  }
  hidePicker(row);
}

function needsPick(row) {
  const p = platformById[row.querySelector("select").value];
  const value = row.querySelector("input").value.trim();
  return p.searchable && value && !row.dataset.id && !row.dataset.noSearch && !p.isDirect?.(value);
}

// Amis Steam de tes propres comptes, chargés une fois (liste d'amis publique requise).
const steamFriendsCache = new Map();

async function steamFriendMatches(query) {
  if (DEMO) return [];
  const mine = myAccounts.filter((a) => a.platform === "steam");
  const lists = await Promise.all(
    mine.map((a) => {
      if (!steamFriendsCache.has(a.user)) {
        steamFriendsCache.set(
          a.user,
          fetch(`${RELAY_URL}/api/steam/friends?user=${encodeURIComponent(a.user)}`)
            .then((res) => (res.ok ? res.json() : { results: [] }))
            .then((d) => d.results || [])
            .catch(() => []),
        );
      }
      return steamFriendsCache.get(a.user);
    }),
  );
  const norm = (t) => (t || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  const q = norm(query);
  if (!q) return [];
  const seen = new Set();
  return lists
    .flat()
    .filter((f) => norm(f.name).includes(q) && !seen.has(f.id) && seen.add(f.id))
    .sort((a, b) => (norm(a.name) === q ? -1 : 0) - (norm(b.name) === q ? -1 : 0))
    .map((f) => ({ ...f, gamesPublic: f.profilePublic, badge: t("cand.steamFriend") }));
}

async function searchAccounts(platform, query) {
  if (DEMO) return demoSearch(query);
  const res = await fetch(`${RELAY_URL}/api/${platform}/search?q=${encodeURIComponent(query)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(relayError(platform, body.code, body.error) || t("error.http", res.status)), { code: body.code });
  return body;
}

function candidateButton(row, c, platform) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "candidate" + (c.gamesPublic ? "" : " private");
  btn.innerHTML = `<img alt=""><span class="cand-text"><span class="cand-name"></span><span class="cand-meta"></span></span><span class="cand-badge"></span>`;
  const img = btn.querySelector("img");
  if (c.avatar) img.src = c.avatar;
  else img.remove();
  btn.querySelector(".cand-name").textContent = c.name;
  btn.querySelector(".cand-meta").textContent =
    [...(c.details || []), regionName(c.country), c.createdYear && t("cand.created", c.createdYear)].filter(Boolean).join(" · ") || "—";
  btn.querySelector(".cand-badge").textContent = c.gamesPublic
    ? c.badge || t("cand.games", fmt(c.gameCount))
    : pt(platform.id, "privateLabel") || t("cand.private");
  btn.title = c.gamesPublic ? t("cand.choose") : t("cand.isPrivate");
  btn.addEventListener("click", () => {
    selectAccount(row, c);
    continueIfReady(row);
  });
  return btn;
}

// Affiche la liste des comptes. Renvoie true si l'utilisateur doit choisir.
async function showPicker(row) {
  // Comptes de l'ami : même liste, mais à la troisième personne (« son compte », « son profil »…)
  const friend = Boolean(row.closest("#friend-accounts"));
  const forFriend = (text) =>
    !friend || !text || LANG !== "fr" ? (friend && text && LANG === "en" ? text.replace(/\byour\b/g, "their").replace(/\bYour\b/g, "Their") : text) : text.replace(/\bton\b/g, "son").replace(/\bTon\b/g, "Son").replace(/\btes\b/g, "ses").replace(/\btape\b/gi, (m) => (m[0] === "T" ? "Tape" : "tape"));
  const platform = row.querySelector("select").value;
  const query = row.querySelector("input").value.trim();
  const picker = row.querySelector(".picker");
  picker.hidden = false;
  picker.innerHTML = `<p class="muted">${escapeHtml(t("picker.searching", query))}</p>`;

  let data;
  const [searched, fromFriends] = await Promise.all([
    searchAccounts(platform, query).catch(() => ({ total: 0, results: [], unavailable: true })),
    // Comparaison : d'abord parmi tes amis Steam (API officielle, jamais bloquée)
    friend && platform === "steam" ? steamFriendMatches(query) : [],
  ]);
  // Recherche en panne : on le dit, et on laisse le visiteur décider (jamais de choix à sa place).
  data = searched;
  if (fromFriends.length) {
    const ids = new Set(fromFriends.map((c) => c.id));
    data = {
      total: Math.max(data.total, fromFriends.length),
      results: [...fromFriends, ...data.results.filter((c) => !ids.has(c.id))].slice(0, 12),
      fromFriends: true,
    };
  }

  if (!data.unavailable && data.results.length === 1 && platformById[platform].isDirect?.(query)) {
    selectAccount(row, data.results[0]);
    return false;
  }

  const p = platformById[platform];
  const title = document.createElement("p");
  title.className = "picker-title";

  if (data.unavailable) {
    // Recherche bloquée par la plateforme : compte trouvé par le nom d'URL proposé, sinon « essayer quand même ».
    title.textContent = t("picker.blocked", p.label);
    const parts = [title];
    if (data.results.length) {
      const sub = document.createElement("p");
      sub.className = "small";
      sub.textContent = t(friend ? "picker.vanityFriend" : "picker.vanity", query);
      const list = document.createElement("div");
      list.className = "candidates";
      list.append(...data.results.map((c) => candidateButton(row, c, p)));
      parts.push(sub, list);
    } else {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "secondary";
      retry.textContent = t("picker.retry", query);
      retry.addEventListener("click", () => {
        row.dataset.noSearch = "1";
        hidePicker(row);
        continueIfReady(row);
      });
      parts.push(retry);
    }
    const hint = document.createElement("p");
    hint.className = "muted small";
    hint.textContent = forFriend(pt(p.id, "notListedHint") || "");
    parts.push(hint);
    picker.replaceChildren(...parts);
    return true;
  }

  if (!data.results.length) {
    title.textContent = t("picker.none", p.label, query);
    const hint = document.createElement("p");
    hint.className = "muted small";
    hint.textContent = forFriend(pt(p.id, "notListedHint") || "");
    picker.replaceChildren(title, hint);
    return true;
  }
  title.textContent = t(friend ? "picker.whichFriend" : "picker.which");
  if (data.fromFriends) title.textContent += t("picker.friendsFirst");
  const list = document.createElement("div");
  list.className = "candidates";
  list.append(...data.results.map((c) => candidateButton(row, c, p)));
  const note = document.createElement("p");
  note.className = "muted small";
  note.textContent = [
    data.total > data.results.length && t("picker.total", fmt(data.total)),
    forFriend(pt(p.id, "notListedHint")),
  ].filter(Boolean).join(" ");
  picker.replaceChildren(title, list, note);
  return true;
}

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Chaque liste de comptes (les tiens, ceux de l'ami) a son action une fois les comptes choisis.
const onListReady = new Map();

function continueIfReady(row) {
  const list = row.closest(".accounts-list");
  const rows = [...list.querySelectorAll(".account-row")];
  if (rows.some((r) => !r.querySelector(".picker").hidden)) return;
  onListReady.get(list)?.(readAccounts(list));
}

async function submitList(list, button) {
  const rows = [...list.querySelectorAll(".account-row")].filter(needsPick);
  if (rows.length) {
    button.disabled = true;
    const waiting = await Promise.all(rows.map(showPicker));
    button.disabled = false;
    if (waiting.some(Boolean)) {
      rows.find((_, i) => waiting[i]).querySelector(".picker").scrollIntoView({ behavior: "smooth", block: "nearest" });
      return; // la suite se fait au clic sur un compte (continueIfReady)
    }
  }
  onListReady.get(list)?.(readAccounts(list));
}

const submit = () => submitList($("#accounts"), $("#submit"));

// Les comptes sont stockés dans l'URL (#steam=pseudo&steam=autre) → lien partageable, rien côté serveur.
// Comptes de l'ami : même format, préfixés par « vs- » (#steam=moi&vs-psn=ami).
function accountsFromHash(prefix = "") {
  const params = new URLSearchParams(location.hash.slice(1));
  return [...params]
    .filter(([k, u]) => u && k.startsWith(prefix) && (prefix || !k.startsWith("vs-")) && platformById[k.slice(prefix.length)]?.available)
    .map(([k, user]) => ({ platform: k.slice(prefix.length), user }));
}

function accountsToHash(accounts, friends = friendAccounts) {
  const params = new URLSearchParams();
  for (const a of accounts) params.append(a.platform, a.user);
  for (const a of friends) params.append(`vs-${a.platform}`, a.user);
  return "#" + params.toString();
}

function updateHash() {
  history.replaceState(null, "", location.pathname + location.search + accountsToHash(myAccounts));
}

// Derniers comptes cherchés, gardés dans ce navigateur seulement (rien côté serveur).
const SAVED_KEY = "playtime-tracker:accounts";

function saveAccounts(accounts) {
  try {
    localStorage.setItem(SAVED_KEY, accountsToHash(accounts, []));
  } catch {
    // navigation privée ou stockage bloqué : tant pis
  }
}

function savedAccounts() {
  try {
    const params = new URLSearchParams((localStorage.getItem(SAVED_KEY) || "").slice(1));
    return [...params].filter(([p, u]) => platformById[p]?.available && u).map(([platform, user]) => ({ platform, user }));
  } catch {
    return [];
  }
}

// ---------- Récupération ----------

async function fetchAccount({ platform, user }) {
  if (DEMO) return demoData(platform, user);
  const res = await fetch(`${RELAY_URL}/api/${platform}?user=${encodeURIComponent(user)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(relayError(platform, body.code, body.error) || t("error.http", res.status));
  return body;
}

// ---------- Agrégation ----------

const gameKey = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

function aggregate(results) {
  const byPlatform = new Map();
  const byAccount = [];
  const byGame = new Map();
  const gamesPerPlatform = new Map();

  for (const r of results) {
    const platform = platformById[r.platform];
    const label = platform?.label || r.platform;
    gamesPerPlatform.set(r.platform, (gamesPerPlatform.get(r.platform) || 0) + r.games.length);

    for (const g of r.games) {
      // Même jeu sur plusieurs comptes ou plateformes → fusionné par nom.
      const key = gameKey(g.name);
      const entry = byGame.get(key) || { name: g.name, icon: g.icon, launcher: 0, tracker: 0, platforms: new Set(), perPlatform: new Map() };
      entry.perPlatform.set(r.platform, (entry.perPlatform.get(r.platform) || 0) + g.minutes);
      // Source « jeu entier » (ex. profil Blizzard) vs launcher (ex. Steam) : comptées à part.
      if (platform?.tracksWholeGame) entry.tracker += g.minutes;
      else entry.launcher += g.minutes;
      entry.minutes = Math.max(entry.launcher, entry.tracker);
      entry.platforms.add(r.platform);
      entry.icon ||= g.icon;
      entry.cover ||= g.cover || null;
      if (g.lastPlayed && (!entry.lastPlayed || g.lastPlayed > entry.lastPlayed)) entry.lastPlayed = g.lastPlayed;
      byGame.set(key, entry);
    }
  }

  // Part de chaque compte dans le total, sans doublon : les plateformes classiques comptent tout ;
  // un compte « jeu entier » (Fortnite, Overwatch) ne compte que le surplus que les plateformes
  // n'ont pas vu. Ainsi, la somme des plateformes (et des comptes) est égale au grand total.
  const rawPlatform = new Map();
  for (const r of results) {
    const whole = platformById[r.platform]?.tracksWholeGame;
    let counted = 0;
    let raw = 0;
    for (const g of r.games) {
      raw += g.minutes;
      if (!whole) {
        counted += g.minutes;
        continue;
      }
      const e = byGame.get(gameKey(g.name));
      const share = e.tracker > 0 ? Math.max(0, e.tracker - e.launcher) / e.tracker : 0;
      counted += g.minutes * share;
    }
    byPlatform.set(r.platform, (byPlatform.get(r.platform) || 0) + counted);
    rawPlatform.set(r.platform, (rawPlatform.get(r.platform) || 0) + raw);
    byAccount.push({ label: r.account.name, platform: r.platform, minutes: counted, raw, games: r.games.length });
  }

  // Le total part des jeux dédoublonnés, pas de la somme des comptes.
  const total = [...byGame.values()].reduce((s, g) => s + g.minutes, 0);
  const sortDesc = (arr) => arr.sort((a, b) => b.minutes - a.minutes);
  return {
    total,
    byPlatform: sortDesc(
      [...byPlatform].map(([id, minutes]) => ({
        label: platformById[id]?.label || id,
        platform: id,
        minutes,
        raw: rawPlatform.get(id) || 0,
        games: gamesPerPlatform.get(id) || 0,
      })),
    ),
    byAccount: sortDesc(byAccount),
    byGame: sortDesc([...byGame.values()]),
  };
}

// ---------- Genres (RAWG via le relais) ----------

const GENRE_GAMES = 40; // jeux les plus joués dont on cherche le genre
const GENRE_BATCH = 10; // limite du relais par appel
let genresRun = 0;

async function fetchGenres(names) {
  if (DEMO) {
    const pool = [["Action", "Aventure"], ["RPG"], ["Indépendant", "Plateforme"], ["Tir"], ["Stratégie", "Simulation"]];
    return Object.fromEntries(names.map((n, i) => [n, pool[i % pool.length]]));
  }
  const batches = [];
  for (let i = 0; i < names.length; i += GENRE_BATCH) batches.push(names.slice(i, i + GENRE_BATCH));
  const responses = await Promise.all(
    batches.map(async (batch) => {
      const params = new URLSearchParams();
      batch.forEach((n) => params.append("g", n));
      const res = await fetch(`${RELAY_URL}/api/genres?${params}`);
      if (!res.ok) throw new Error(t("error.http", res.status));
      return (await res.json()).genres;
    }),
  );
  return Object.assign({}, ...responses);
}

async function renderGenres(games) {
  const run = ++genresRun;
  const card = $("#genres-card");
  const top = games.filter((g) => g.minutes > 0).slice(0, GENRE_GAMES);
  if (!top.length) return (card.hidden = true);

  let genres;
  try {
    genres = await fetchGenres(top.map((g) => g.name));
  } catch {
    card.hidden = true; // genres indisponibles : on n'affiche simplement pas la carte
    return;
  }
  if (run !== genresRun) return; // une recherche plus récente a été lancée entre-temps

  // Un jeu à plusieurs genres partage ses heures à parts égales entre eux.
  const byGenre = new Map();
  let classified = 0;
  for (const g of top) {
    const list = genres[g.name] || [];
    if (!list.length) continue;
    classified += g.minutes;
    for (const genre of list) byGenre.set(genre, (byGenre.get(genre) || 0) + g.minutes / list.length);
  }
  if (!byGenre.size) return (card.hidden = true);

  const total = games.reduce((s, g) => s + g.minutes, 0);
  const items = [...byGenre].map(([label, minutes]) => ({ label: genre(label), minutes, raw: label })).sort((a, b) => b.minutes - a.minutes);
  recapData.genres = items.filter((i) => i.raw !== "Indépendant").map((i) => i.label);
  const topGenre = items.find((i) => i.raw !== "Indépendant")?.raw;
  if (topGenre) renderNextGames(topGenre, games);
  for (const i of items) delete i.raw;
  renderBars($("#by-genre"), items.slice(0, 10));
  const share = Math.round((classified / Math.max(1, total)) * 100);
  $("#genres-note").textContent =
    t("genres.note", share, top.length);
  card.hidden = false;
}

// ---------- Affichage ----------

// ---------- « Ton prochain jeu » : suggestions du genre préféré, liens affiliés ----------

function storeLink(name) {
  const base = LANG === "fr" ? "https://www.instant-gaming.com/fr/rechercher/" : "https://www.instant-gaming.com/en/search/";
  return `${base}?${new URLSearchParams({ q: name, igr: AFFILIATE.instantGaming })}`;
}

async function renderNextGames(rawGenre, games) {
  const box = $("#next-games");
  if (!AFFILIATE.instantGaming || DEMO) return (box.hidden = true);
  const params = new URLSearchParams({ genre: rawGenre, n: "6" });
  games.slice(0, 40).forEach((g) => params.append("played", g.name));
  let data;
  try {
    const res = await fetch(`${RELAY_URL}/api/suggest?${params}`);
    data = res.ok ? await res.json() : null;
  } catch {}
  if (!data?.results?.length) return (box.hidden = true);
  $("#next-title").textContent = t("next.title", genre(rawGenre));
  $("#next-list").replaceChildren(
    ...data.results.map((name) => {
      const a = document.createElement("a");
      a.className = "next-game";
      a.href = storeLink(name);
      a.target = "_blank";
      a.rel = "sponsored noopener";
      a.textContent = name;
      return a;
    }),
  );
  box.hidden = false;
}

// Squelettes affichés pendant la recherche, à la place des résultats précédents.
function renderSkeletons(accounts) {
  const sk = (cls = "") => {
    const span = document.createElement("span");
    span.className = `skel ${cls}`;
    return span;
  };
  $("#statuses").replaceChildren(
    ...accounts.map((a) => {
      const div = document.createElement("div");
      div.className = "status pending";
      div.append(platformIcon(a.platform), t("status.pending", platformById[a.platform].label, a.row?.querySelector("input").value.trim() || a.user), sk());
      return div;
    }),
  );
  $("#total-hours").replaceChildren(sk("skel-total"));
  $("#total-sub").textContent = "";
  $("#stat-tiles").replaceChildren(...Array.from({ length: 4 }, () => sk("skel-tile")));
  $("#platform-share").hidden = true;
  $("#platform-note").hidden = true;
  for (const id of ["#by-platform", "#by-account"]) $(id).replaceChildren(...[90, 65, 40].map((w) => Object.assign(sk("skel-line"), { style: `width:${w}%` })));
  $("#podium").replaceChildren(
    ...Array.from({ length: 5 }, () => {
      const li = document.createElement("li");
      li.className = "podium-item";
      li.append(sk("skel-cover"), Object.assign(sk("skel-line"), { style: "width:60%;margin:14px 12px" }), Object.assign(sk("skel-line"), { style: "width:40%;margin:0 12px 16px" }));
      return li;
    }),
  );
  $("#game-tabs").replaceChildren();
  $("#games").replaceChildren(
    ...Array.from({ length: 5 }, () => {
      const tr = document.createElement("tr");
      tr.className = "skel-row";
      for (const w of [55, 35, 20]) {
        const td = document.createElement("td");
        td.append(Object.assign(sk("skel-line"), { style: `width:${w}%;margin:0` }));
        tr.append(td);
      }
      return tr;
    }),
  );
  $("#games-more").textContent = "";
  $("#games-note").hidden = true;
  $("#genres-card").hidden = true;
  $("#next-games").hidden = true;
}

// Barre de répartition : une couleur par plateforme, dans l'ordre fixe des plateformes (jamais selon le rang).
function renderShare(byPlatform) {
  const sum = byPlatform.reduce((acc, p) => acc + p.minutes, 0);
  const order = PLATFORMS.map((p) => p.id);
  const items = [...byPlatform].sort((a, b) => order.indexOf(a.platform) - order.indexOf(b.platform));
  $("#platform-share").hidden = items.length < 2;
  $("#platform-share").replaceChildren(
    ...items.map((p) => {
      const seg = document.createElement("span");
      seg.className = "share-seg";
      seg.style.flexGrow = String(p.minutes);
      seg.style.setProperty("--bar", `var(--pf-${p.platform})`);
      seg.dataset.tip = `${p.label} : ${pct(p.minutes, sum)} · ${fmt(hours(p.minutes))} h`;
      seg.tabIndex = 0;
      if (p.minutes / sum >= 0.12) {
        const label = document.createElement("span");
        label.className = "share-label";
        label.textContent = pct(p.minutes, sum);
        seg.append(label);
      }
      return seg;
    }),
  );
}

function statTile(value, label) {
  const div = document.createElement("div");
  div.className = "stat-tile";
  const v = document.createElement("strong");
  v.textContent = value;
  const l = document.createElement("span");
  l.textContent = label;
  div.append(v, l);
  return div;
}

function renderStats(data) {
  const games = data.byGame.filter((g) => g.minutes > 0);
  const over100 = games.filter((g) => g.minutes >= 100 * 60).length;
  const days = data.total / 60 / 24;
  const films = Math.round(data.total / 120); // film moyen ≈ 2 h
  $("#stat-tiles").replaceChildren(
    statTile(fmt(Math.round(days)), t("stats.days", Math.round(days))),
    statTile(fmt(games.length), t("stats.games", games.length)),
    statTile(fmt(over100), t("stats.over100")),
    statTile(fmt(films), t("stats.films")),
  );
}

function cover(g, className) {
  const box = document.createElement("div");
  box.className = className;
  const first = [...g.platforms][0];
  box.style.setProperty("--pf", `var(--pf-${first})`);
  box.append(platformIcon(first, "cover-fallback"));
  const src = g.cover || g.icon;
  if (src) {
    const img = new Image();
    img.alt = "";
    img.loading = "lazy";
    img.src = src;
    img.onload = () => box.classList.add("loaded");
    img.onerror = () => {
      // Bannière absente (vieux jeu, jeu retiré) : on retente avec la petite icône, sinon logo de la plateforme.
      if (g.icon && img.src !== g.icon) img.src = g.icon;
      else img.remove();
    };
    box.append(img);
  }
  return box;
}

function renderPodium(games, total) {
  const top = games.filter((g) => g.minutes > 0).slice(0, 5);
  $("#podium").replaceChildren(
    ...top.map((g, i) => {
      const li = document.createElement("li");
      li.className = "podium-item" + (i === 0 ? " first" : "");
      li.append(cover(g, "podium-cover"));
      const body = document.createElement("div");
      body.className = "podium-body";
      body.innerHTML = `<span class="podium-rank"></span><span class="podium-name"></span><span class="podium-hours"></span><span class="podium-meta"></span>`;
      body.querySelector(".podium-rank").textContent = `#${i + 1}`;
      body.querySelector(".podium-name").textContent = g.name;
      body.querySelector(".podium-hours").textContent = `${fmt(hours(g.minutes))} h`;
      const meta = body.querySelector(".podium-meta");
      meta.append(t("podium.share", pct(g.minutes, total)));
      for (const id of g.platforms) meta.append(platformIcon(id));
      li.append(body);
      return li;
    }),
  );
}

// Le total défile jusqu'à sa valeur (sauf si l'utilisateur préfère moins d'animations).
function countUp(el, target) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || target < 10) {
    el.textContent = fmt(target);
    return;
  }
  const start = performance.now();
  const duration = 1200;
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const pct = (part, whole) => {
  const v = (part / Math.max(1, whole)) * 100;
  const sign = LANG === "fr" ? "\u00a0%" : "%"; // 29 % en français, 29% en anglais
  return v >= 10 ? `${Math.round(v)}${sign}` : `${fmt(Math.round(v * 10) / 10)}${sign}`;
};

function renderBars(container, items, { whole } = {}) {
  const max = Math.max(1, ...items.map((i) => i.minutes));
  const sum = whole || items.reduce((acc, i) => acc + i.minutes, 0);
  container.replaceChildren(
    ...items.map((i) => {
      const row = document.createElement("div");
      row.className = "bar";
      row.innerHTML = `<span class="bar-label"></span><span class="bar-track"><span class="bar-fill"></span></span><span class="bar-value"></span>`;
      const label = row.querySelector(".bar-label");
      label.textContent = i.label;
      if (i.platform) {
        label.prepend(platformIcon(i.platform));
        row.style.setProperty("--bar", `var(--pf-${i.platform})`);
      }
      row.querySelector(".bar-fill").style.width = `${(i.minutes / max) * 100}%`;
      const deduped = i.raw != null && i.raw - i.minutes >= 30;
      row.dataset.tip = [
        `${i.label} : ${h1(i.minutes)} h`,
        pct(i.minutes, sum),
        i.games != null && t("bar.games", i.games),
      ].filter(Boolean).join(" · ") +
        (deduped ? t("bar.dedup", h1(i.raw), h1(i.raw - i.minutes)) : "");
      if (deduped) label.append(Object.assign(document.createElement("span"), { className: "dedup-mark", textContent: "*" }));
      row.tabIndex = 0;
      row.querySelector(".bar-value").textContent = `${fmt(hours(i.minutes))} h`;
      return row;
    }),
  );
}

let allGames = [];
let gameTab = "all";

const h1 = (minutes) => fmt(Math.round((minutes / 60) * 10) / 10);

function renderTabs() {
  const counts = new Map();
  for (const g of allGames) for (const id of g.platforms) counts.set(id, (counts.get(id) || 0) + 1);
  if (gameTab !== "all" && !counts.has(gameTab)) gameTab = "all";
  const tabs = [["all", t("games.all"), allGames.length], ...PLATFORMS.filter((p) => counts.has(p.id)).map((p) => [p.id, p.label, counts.get(p.id)])];
  $("#game-tabs").hidden = tabs.length <= 2; // une seule plateforme : les onglets n'apportent rien
  $("#game-tabs").replaceChildren(
    ...tabs.map(([id, label, n]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tab";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(id === gameTab));
      if (id !== "all") {
        b.style.setProperty("--pf", `var(--pf-${id})`);
        b.append(platformIcon(id));
      }
      const count = document.createElement("span");
      count.className = "tab-count";
      count.textContent = n;
      b.append(label, count);
      b.addEventListener("click", () => {
        gameTab = id;
        renderTabs();
        renderGames();
      });
      return b;
    }),
  );
}

function renderGames() {
  const q = $("#game-filter").value.trim().toLowerCase();
  const onTab = gameTab === "all" ? allGames : allGames.filter((g) => g.perPlatform.has(gameTab));
  const minutesOf = (g) => (gameTab === "all" ? g.minutes : g.perPlatform.get(gameTab));
  const list = onTab.filter((g) => !q || g.name.toLowerCase().includes(q)).sort((a, b) => minutesOf(b) - minutesOf(a));
  $("#games").replaceChildren(
    ...list.slice(0, GAMES_SHOWN).map((g) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td class="game"><div class="game-cell"><span></span></div></td><td class="platforms"></td><td class="num"></td>`;
      tr.querySelector(".game-cell span").textContent = g.name;
      tr.querySelector(".game-cell").prepend(cover(g, "row-cover"));
      const several = g.perPlatform.size > 1;
      for (const [id, minutes] of g.perPlatform) {
        const chip = document.createElement("span");
        chip.className = "pf-chip" + (gameTab !== "all" && id !== gameTab ? " dim" : "");
        chip.style.setProperty("--pf", `var(--pf-${id})`);
        const label = platformById[id]?.label || id;
        const note = pt(id, "note");
        // Info-bulle maison : immédiate au survol, et au tap sur téléphone (focus).
        chip.dataset.tip = `${label} : ${h1(minutes)} h${note ? ` · ${note}` : ""}`;
        chip.tabIndex = 0;
        chip.setAttribute("aria-label", chip.dataset.tip);
        const text = document.createElement("span");
        text.className = "chip-text";
        text.textContent = several ? `${label} ${fmt(hours(minutes))} h` : label;
        chip.append(platformIcon(id), text);
        tr.children[1].append(chip);
      }
      tr.children[2].textContent = h1(minutesOf(g));
      return tr;
    }),
  );
  $("#games-more").textContent =
    list.length > GAMES_SHOWN ? t("games.more", list.length - GAMES_SHOWN) : "";

  // Explique le calcul quand un même jeu est compté à la fois par une console et par le compte du jeu.
  const overlaps = allGames.filter((g) => g.launcher > 0 && g.tracker > 0).map((g) => g.name);
  $("#games-note").hidden = !overlaps.length || gameTab !== "all";
  $("#games-note").textContent = overlaps.length
    ? t("games.overlap", overlaps.join(", "))
    : "";
}

function renderStatuses(accounts, outcomes) {
  $("#statuses").replaceChildren(
    ...outcomes.map((o, i) => {
      const a = accounts[i];
      const div = document.createElement("div");
      const label = platformById[a.platform].label;
      div.style.setProperty("--pf", `var(--pf-${a.platform})`);
      queueMicrotask(() => div.prepend(platformIcon(a.platform)));
      if (o.status === "fulfilled") {
        div.className = "status ok";
        const n = o.value.games.length;
        div.textContent = t("status.ok", label, o.value.account.name, n, pt(a.platform, "note"));
      } else {
        div.className = "status error";
        const shown = a.row?.querySelector("input").value.trim() || a.user;
        div.textContent = t("status.err", label, shown, o.reason.message);
      }
      return div;
    }),
  );
}

async function run(accounts) {
  if (!accounts.length) return;
  myAccounts = accounts.map(({ platform, user }) => ({ platform, user }));
  updateHash();
  if (!DEMO) saveAccounts(accounts);

  const button = $("#submit");
  button.disabled = true;
  button.textContent = t("form.searching");
  $("#results").hidden = false;
  renderSkeletons(accounts);
  $("#recap").disabled = $("#share").disabled = $("#wrapped").disabled = true;

  try {
    const outcomes = await Promise.allSettled(accounts.map(fetchAccount));
    // Affiche le nom du compte trouvé à la place d'un identifiant brut (lien partagé, URL collée…)
    outcomes.forEach((o, i) => {
      const row = accounts[i].row;
      if (o.status === "fulfilled" && row?.isConnected) selectAccount(row, o.value.account);
    });
    renderStatuses(accounts, outcomes);
    const results = outcomes.filter((o) => o.status === "fulfilled").map((o) => o.value);
    const data = aggregate(results);

    countUp($("#total-hours"), hours(data.total));
    $("#total-sub").textContent =
      t("total.sub", results.length);
    Object.assign(recapData, { total: data.total, byPlatform: data.byPlatform, byGame: data.byGame, genres: [] });
    renderShare(data.byPlatform);
    const deduped = data.byPlatform.filter((p) => p.raw - p.minutes >= 30).map((p) => p.label);
    $("#platform-note").hidden = !deduped.length;
    $("#platform-note").textContent = deduped.length
      ? t("platform.note", deduped.join(", "))
      : "";
    renderBars($("#by-platform"), data.byPlatform);
    renderStats(data);
    renderPodium(data.byGame, data.total);
    renderBars($("#by-account"), data.byAccount);
    allGames = data.byGame;
    renderTabs();
    renderGames();
    renderGenres(data.byGame);
    myData = { ...data, name: results[0]?.account.name || "Toi" };
    renderCompare();
  } finally {
    button.disabled = false;
    button.textContent = t("form.submit");
    $("#recap").disabled = $("#share").disabled = $("#wrapped").disabled = false;
  }
}

// ---------- Comparer avec un ami ----------

async function runFriend(accounts) {
  if (!accounts.length) return;
  friendAccounts = accounts.map(({ platform, user }) => ({ platform, user }));
  updateHash();
  const button = $("#compare-submit");
  button.disabled = true;
  button.textContent = t("form.searching");
  $("#compare-result").hidden = false;
  $("#compare-result").replaceChildren(Object.assign(document.createElement("span"), { className: "skel", style: "height:180px" }));
  try {
    const outcomes = await Promise.allSettled(accounts.map(fetchAccount));
    outcomes.forEach((o, i) => {
      const row = accounts[i].row;
      if (o.status === "fulfilled" && row?.isConnected) selectAccount(row, o.value.account);
    });
    const failed = outcomes.map((o, i) => [o, accounts[i]]).filter(([o]) => o.status === "rejected");
    $("#compare-errors").replaceChildren(
      ...failed.map(([o, a]) => {
        const div = document.createElement("div");
        div.className = "status error";
        div.append(platformIcon(a.platform), t("status.err", platformById[a.platform].label, a.row?.querySelector("input").value.trim() || a.user, o.reason.message));
        return div;
      }),
    );
    const results = outcomes.filter((o) => o.status === "fulfilled").map((o) => o.value);
    friendData = results.length ? { ...aggregate(results), name: results[0].account.name } : null;
    renderCompare();
  } finally {
    button.disabled = false;
    button.textContent = t("compare.submit");
  }
}

function sideStat(label, mine, theirs, format = (v) => fmt(v)) {
  const row = document.createElement("div");
  row.className = "vs-stat";
  const lead = mine === theirs ? "" : mine > theirs ? "me" : "friend";
  row.innerHTML = `<span class="vs-val me"></span><span class="vs-label"></span><span class="vs-val friend"></span>`;
  row.children[0].textContent = format(mine);
  row.children[1].textContent = label;
  row.children[2].textContent = format(theirs);
  if (lead) row.querySelector(`.vs-val.${lead}`).classList.add("lead");
  return row;
}

function renderCompare() {
  const box = $("#compare-result");
  if (!myData || !friendData) {
    if (!friendData) box.hidden = true;
    return;
  }
  box.hidden = false;
  const me = myData;
  const them = friendData;
  const meName = me.name;
  const themName = them.name;

  // Bandeau : les deux totaux face à face, barre proportionnelle
  const head = document.createElement("div");
  head.className = "vs-head";
  head.innerHTML = `
    <div class="vs-side me"><span class="vs-name"></span><strong class="vs-total"></strong><span class="vs-unit">${t("compare.hours")}</span></div>
    <div class="vs-badge" aria-hidden="true">VS</div>
    <div class="vs-side friend"><span class="vs-name"></span><strong class="vs-total"></strong><span class="vs-unit">${t("compare.hours")}</span></div>`;
  head.querySelector(".me .vs-name").textContent = meName;
  head.querySelector(".me .vs-total").textContent = fmt(hours(me.total));
  head.querySelector(".friend .vs-name").textContent = themName;
  head.querySelector(".friend .vs-total").textContent = fmt(hours(them.total));

  const sum = Math.max(1, me.total + them.total);
  const tug = document.createElement("div");
  tug.className = "vs-tug";
  tug.setAttribute("role", "img");
  const meShare = Math.round((me.total / sum) * 100);
  tug.setAttribute("aria-label", `${meName} ${pct(me.total, sum)}, ${themName} ${pct(them.total, sum)}`);
  tug.innerHTML = `<span class="me"></span><span class="friend"></span>`;
  tug.children[0].style.flexGrow = String(me.total);
  tug.children[1].style.flexGrow = String(them.total);
  tug.children[0].dataset.tip = `${meName} : ${pct(me.total, sum)}`;
  tug.children[1].dataset.tip = `${themName} : ${pct(them.total, sum)}`;

  const verdict = document.createElement("p");
  verdict.className = "vs-verdict";
  const diff = Math.abs(hours(me.total) - hours(them.total));
  verdict.textContent =
    diff === 0 ? t("compare.tie") : t("compare.more", me.total > them.total ? meName : themName, fmt(diff));

  // Statistiques face à face
  const playedMe = me.byGame.filter((g) => g.minutes > 0);
  const playedThem = them.byGame.filter((g) => g.minutes > 0);
  const stats = document.createElement("div");
  stats.className = "vs-stats";
  stats.append(
    sideStat(t("compare.played"), playedMe.length, playedThem.length),
    sideStat(t("compare.over100"), playedMe.filter((g) => g.minutes >= 6000).length, playedThem.filter((g) => g.minutes >= 6000).length),
    sideStat(t("compare.favHours"), hours(playedMe[0]?.minutes || 0), hours(playedThem[0]?.minutes || 0)),
  );
  const fav = document.createElement("div");
  fav.className = "vs-stat vs-fav";
  fav.innerHTML = `<span class="vs-val me"></span><span class="vs-label">${t("compare.fav")}</span><span class="vs-val friend"></span>`;
  fav.children[0].textContent = playedMe[0]?.name || "—";
  fav.children[2].textContent = playedThem[0]?.name || "—";
  stats.append(fav);

  // Par plateforme : heures sans doublon de chacun (même règle que la carte « Par plateforme »)
  const pfMe = new Map(me.byPlatform.map((p) => [p.platform, p]));
  const pfThem = new Map(them.byPlatform.map((p) => [p.platform, p]));
  const pfIds = PLATFORMS.map((p) => p.id).filter((id) => pfMe.has(id) || pfThem.has(id));
  const pfTitle = document.createElement("h3");
  pfTitle.className = "vs-subtitle";
  pfTitle.textContent = t("compare.byPlatform");
  const pfList = document.createElement("div");
  pfList.className = "vs-games";
  const pfMax = Math.max(1, ...pfIds.map((id) => Math.max(pfMe.get(id)?.minutes || 0, pfThem.get(id)?.minutes || 0)));
  let anyDedup = false;
  for (const id of pfIds) {
    const a = pfMe.get(id);
    const b = pfThem.get(id);
    const mine = a?.minutes || 0;
    const theirs = b?.minutes || 0;
    const row = document.createElement("div");
    row.className = "vs-game";
    row.innerHTML = `
      <span class="vs-h me"></span>
      <span class="vs-bar me"><span></span></span>
      <span class="vs-gname"></span>
      <span class="vs-bar friend"><span></span></span>
      <span class="vs-h friend"></span>`;
    const cell = (minutes, src) => {
      if (!src) return "—";
      return `${fmt(hours(minutes))} h${src.raw - src.minutes >= 30 ? " *" : ""}`;
    };
    row.querySelector(".vs-h.me").textContent = cell(mine, a);
    row.querySelector(".vs-h.friend").textContent = cell(theirs, b);
    for (const [side, src] of [["me", a], ["friend", b]]) {
      if (src && src.raw - src.minutes >= 30) {
        anyDedup = true;
        const el = row.querySelector(`.vs-h.${side}`);
        el.dataset.tip = t("compare.dedupTip", h1(src.minutes), h1(src.raw));
        el.tabIndex = 0;
      }
    }
    row.querySelector(".vs-bar.me span").style.width = `${(mine / pfMax) * 100}%`;
    row.querySelector(".vs-bar.friend span").style.width = `${(theirs / pfMax) * 100}%`;
    const name = row.querySelector(".vs-gname");
    name.classList.add("vs-pf");
    name.style.setProperty("--pf", `var(--pf-${id})`);
    name.append(platformIcon(id), platformById[id]?.label || id);
    if (mine !== theirs) row.querySelector(`.vs-h.${mine > theirs ? "me" : "friend"}`).classList.add("lead");
    pfList.append(row);
  }
  const pfNote = document.createElement("p");
  pfNote.className = "muted small";
  pfNote.textContent = anyDedup
    ? t("compare.dedupNote")
    : "";

  // Jeux en commun : heures de chacun, barres face à face
  const theirs = new Map(playedThem.map((g) => [gameKey(g.name), g]));
  const common = playedMe
    .filter((g) => theirs.has(gameKey(g.name)))
    .map((g) => ({ name: g.name, me: g.minutes, them: theirs.get(gameKey(g.name)).minutes, game: g }))
    .sort((a, b) => b.me + b.them - (a.me + a.them));
  const wonMe = common.filter((c) => c.me > c.them).length;
  const wonThem = common.filter((c) => c.them > c.me).length;

  const commonTitle = document.createElement("h3");
  commonTitle.className = "vs-subtitle";
  commonTitle.textContent = common.length
    ? t("compare.common", common.length, meName, wonMe, themName, wonThem)
    : t("compare.noCommon");

  const list = document.createElement("div");
  list.className = "vs-games";
  const max = Math.max(1, ...common.map((c) => Math.max(c.me, c.them)));
  for (const c of common.slice(0, 15)) {
    const row = document.createElement("div");
    row.className = "vs-game";
    row.innerHTML = `
      <span class="vs-h me"></span>
      <span class="vs-bar me"><span></span></span>
      <span class="vs-gname"></span>
      <span class="vs-bar friend"><span></span></span>
      <span class="vs-h friend"></span>`;
    row.querySelector(".vs-h.me").textContent = `${fmt(hours(c.me))} h`;
    row.querySelector(".vs-h.friend").textContent = `${fmt(hours(c.them))} h`;
    row.querySelector(".vs-bar.me span").style.width = `${(c.me / max) * 100}%`;
    row.querySelector(".vs-bar.friend span").style.width = `${(c.them / max) * 100}%`;
    const name = row.querySelector(".vs-gname");
    name.textContent = c.name;
    name.prepend(cover(c.game, "row-cover"));
    if (c.me !== c.them) row.querySelector(`.vs-h.${c.me > c.them ? "me" : "friend"}`).classList.add("lead");
    list.append(row);
  }
  const more = document.createElement("p");
  more.className = "muted small";
  more.textContent = common.length > 15 ? t("compare.moreCommon", common.length - 15) : "";

  box.replaceChildren(head, tug, verdict, stats, pfTitle, pfList, pfNote, commonTitle, list, more);
}

// ---------- Démo (?demo dans l'URL) : données fictives, sans relais ----------

function demoData(platform, user) {
  const names = ["Portal 2", "Hades", "Stardew Valley", "Fortnite", "Elden Ring", "Celeste", "Overwatch 2"];
  let seed = [...user].reduce((s, c) => s + c.charCodeAt(0), 0);
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  // Les comptes « jeu entier » (Fortnite, Overwatch) ne renvoient que leur jeu.
  const whole = { fortnite: "Fortnite", overwatch: "Overwatch 2" }[platform];
  if (whole) {
    return Promise.resolve({ platform, account: { id: user, name: user }, games: [{ id: "1", name: whole, minutes: 40000 + Math.round(rand() * 60000) }] });
  }
  return new Promise((resolve) =>
    setTimeout(() => resolve({
      platform,
      account: { id: user, name: demoNames[user] || user },
      games: names.filter(() => rand() > 0.3).map((name, i) => ({
        id: String(i),
        name,
        minutes: Math.round(rand() * 30000),
        cover: DEMO_COVERS[name] || null,
        lastPlayed: new Date(Date.UTC(rand() > 0.35 ? 2026 : 2025, Math.floor(rand() * 12), 1 + Math.floor(rand() * 27))).toISOString(),
      })),
    }), 300),
  );
}

const demoNames = {};
// Bannières Steam publiques, pour la démo uniquement
const DEMO_COVERS = Object.fromEntries(
  [["Portal 2", 620], ["Hades", 1145360], ["Stardew Valley", 413150], ["Elden Ring", 1245620], ["Celeste", 504230]].map(([n, id]) => [
    n,
    `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`,
  ]),
);

function demoSearch(query) {
  const make = (i, extra) => {
    const id = String(76561198000000000n + BigInt(query.length * 1000 + i));
    const name = i === 0 ? query : `${query}${["_fr", "TV", "42"][i - 1]}`;
    demoNames[id] = name;
    return { id, name, avatar: null, url: "#", ...extra };
  };
  return new Promise((resolve) =>
    setTimeout(() => resolve({
      total: 4,
      results: [
        make(0, { country: "FR", createdYear: 2014, gamesPublic: true, gameCount: 187 }),
        make(1, { country: "BE", createdYear: 2019, gamesPublic: true, gameCount: 12 }),
        make(2, { country: null, createdYear: null, gamesPublic: false, gameCount: null }),
      ],
    }), 300),
  );
}

// ---------- Initialisation ----------

// ---------- Animation d'entrée et décor ----------

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ALL_ICONS = [...PLATFORM_ICON_IDS.map((id) => ["pf", id]), ...GLYPH_NAMES.map((n) => ["glyph", n])];

function makeIcon([kind, name], className) {
  return kind === "pf" ? platformIcon(name, className) : glyphIcon(name, className);
}

function playIntro() {
  let seen = false;
  try {
    seen = sessionStorage.getItem("intro-seen") === "1";
    sessionStorage.setItem("intro-seen", "1");
  } catch {}
  // Pas d'animation : déjà vue, mouvement réduit demandé, ou lien partagé (le visiteur veut le résultat).
  if (seen || reducedMotion || DEMO || location.hash.length > 1) return;

  const intro = $("#intro");
  const field = intro.querySelector(".intro-field");
  const N = 22;
  for (let i = 0; i < N; i++) {
    const icon = makeIcon(ALL_ICONS[i % ALL_ICONS.length], "intro-icon");
    const angle = (i / N) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 38 + Math.random() * 18; // en vmax, hors de l'écran
    icon.style.setProperty("--x", `${Math.cos(angle) * dist}vmax`);
    icon.style.setProperty("--y", `${Math.sin(angle) * dist}vmax`);
    icon.style.setProperty("--r", `${Math.round(Math.random() * 720 - 360)}deg`);
    icon.style.setProperty("--d", `${Math.round(Math.random() * 350)}ms`);
    icon.style.setProperty("--s", (0.7 + Math.random() * 0.9).toFixed(2));
    const [kind, name] = ALL_ICONS[i % ALL_ICONS.length];
    icon.style.color = kind === "pf" ? `var(--pf-${name})` : ["var(--accent)", "var(--accent-2)", "#f2c94c", "#e24d8b"][i % 4];
    field.append(icon);
  }
  intro.hidden = false;
  document.body.classList.add("intro-playing");

  let done = false;
  const close = () => {
    if (done) return;
    done = true;
    intro.classList.add("leaving");
    document.body.classList.remove("intro-playing");
    setTimeout(() => intro.remove(), 600);
  };
  setTimeout(close, 2300);
  intro.addEventListener("click", close);
  addEventListener("keydown", close, { once: true });
}

function buildBackground() {
  const deco = $(".bg-deco");
  const spots = [
    [6, 18], [88, 12], [18, 62], [76, 48], [94, 78], [40, 88], [58, 22], [4, 92], [30, 36], [66, 70], [84, 32], [48, 54],
  ];
  spots.forEach(([x, y], i) => {
    const icon = makeIcon(ALL_ICONS[(i * 5) % ALL_ICONS.length], "bg-icon");
    icon.style.left = `${x}%`;
    icon.style.top = `${y}%`;
    icon.style.setProperty("--size", `${40 + ((i * 37) % 70)}px`);
    icon.style.setProperty("--dur", `${18 + ((i * 7) % 14)}s`);
    icon.style.setProperty("--delay", `${-i * 2.3}s`);
    icon.style.setProperty("--rot", `${(i * 47) % 60 - 30}deg`);
    deco.append(icon);
  });
  // Logos des plateformes disponibles, sous le texte d'accueil
  $("#hero-platforms").replaceChildren(
    ...PLATFORMS.filter((p) => p.available).map((p) => {
      const span = document.createElement("span");
      span.className = "hero-pf";
      span.style.setProperty("--pf", `var(--pf-${p.id})`);
      span.append(platformIcon(p.id), p.label);
      return span;
    }),
  );
}

applyStatic();

// Pied de page : dons et mentions légales
{
  const links = [];
  if (DONATE_URL) links.push(Object.assign(document.createElement("a"), { href: DONATE_URL, target: "_blank", rel: "noopener", textContent: t("footer.donate") }));
  if (document.querySelector('link[rel="legal"]')) links.push(Object.assign(document.createElement("a"), { href: `legal.html${LANG === "en" ? "?lang=en" : ""}`, textContent: t("footer.legal") }));
  links.forEach((a, i) => $("#footer-links").append(...(i ? [" · ", a] : [a])));
  $("#footer-links").hidden = !links.length;
  const donate = $(".recap-donate");
  if (DONATE_URL) {
    donate.href = DONATE_URL;
    donate.hidden = false;
    $("#support-btn").href = DONATE_URL;
    $("#support-card").hidden = false;
  }
}
document.title = t("doc.title");
$("#lang-toggle").textContent = LANG === "fr" ? "EN" : "FR";
$("#lang-toggle").addEventListener("click", switchLanguage);

playIntro();
buildBackground();

$("#add-account").addEventListener("click", () => addRow().focus());
$("#accounts-form").addEventListener("submit", (e) => {
  e.preventDefault();
  submit();
});
$("#game-filter").addEventListener("input", renderGames);
// ---------- Thème clair / sombre ----------

const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor"/></svg>';

function currentTheme() {
  return document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
}

function syncThemeButton() {
  const light = currentTheme() === "light";
  const btn = $("#theme-toggle");
  btn.innerHTML = light ? MOON : SUN;
  btn.setAttribute("aria-label", t(light ? "theme.toDark" : "theme.toLight"));
  btn.title = btn.getAttribute("aria-label");
}

$("#theme-toggle").addEventListener("click", () => {
  const next = currentTheme() === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("theme", next);
  } catch {}
  syncThemeButton();
});
matchMedia("(prefers-color-scheme: light)").addEventListener("change", syncThemeButton);
syncThemeButton();

// ---------- Wrapped de l'année (saisonnier) ----------
const wrappedActive = WRAPPED && new Date() <= new Date(`${WRAPPED.until}T23:59:59`);
if (wrappedActive) {
  $("#wrapped").textContent = t("wrapped.button", WRAPPED.year);
  $("#wrapped").hidden = false;
  $("#wrapped-banner").textContent = t("wrapped.banner", WRAPPED.year);
  $("#wrapped-banner").hidden = false;
  $("#wrapped-banner").addEventListener("click", (e) => {
    e.preventDefault();
    $("#accounts input")?.focus();
  });
  $("#wrapped").addEventListener("click", () =>
    openRecap({ ...recapData, platforms: PLATFORMS, url: location.host + location.pathname.replace(/\/$/, ""), year: WRAPPED.year }, "wrapped"),
  );
}

$("#recap").addEventListener("click", () =>
  openRecap({ ...recapData, platforms: PLATFORMS, url: location.host + location.pathname.replace(/\/$/, "") }),
);
$("#share").addEventListener("click", async () => {
  const button = $("#share");
  const url = location.href;
  // Téléphone : feuille de partage du système (WhatsApp, Discord…) ; ordinateur : copie du lien.
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: t("share.title"), text: t("share.text", $("#total-hours").textContent), url });
      return;
    } catch (err) {
      if (err.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = t("total.copied");
  } catch {
    prompt(t("total.copyPrompt"), url);
  }
  setTimeout(() => (button.textContent = t("total.share")), 2000);
});

if (!RELAY_URL && !DEMO) {
  const w = $("#relay-warning");
  w.hidden = false;
  w.innerHTML = t("relay.missing");
}

onListReady.set($("#accounts"), run);
onListReady.set($("#friend-accounts"), runFriend);
$("#add-friend-account").addEventListener("click", () => addRow("steam", "", $("#friend-accounts")).focus());
$("#friend-form").addEventListener("submit", (e) => {
  e.preventDefault();
  submitList($("#friend-accounts"), $("#compare-submit"));
});
$("#compare-open").addEventListener("click", () => {
  $("#compare-open").hidden = true;
  $("#friend-form").hidden = false;
  if (!$("#friend-accounts").children.length) addRow("steam", "", $("#friend-accounts"));
  $("#friend-accounts input").focus();
});

// Lire les deux listes avant tout lancement (lancer l'une réécrit l'adresse).
const initial = accountsFromHash();
const friendInitial = accountsFromHash("vs-");
myAccounts = initial.map(({ platform, user }) => ({ platform, user }));
if (friendInitial.length) {
  $("#compare-open").hidden = true;
  $("#friend-form").hidden = false;
  friendInitial.forEach((a) => addRow(a.platform, a.user, $("#friend-accounts")));
  submitList($("#friend-accounts"), $("#compare-submit"));
}

if (initial.length) {
  initial.forEach((a) => addRow(a.platform, a.user));
  submit();
} else {
  // Visite suivante : on pré-remplit les comptes déjà cherchés, sans lancer la recherche.
  const saved = DEMO ? [] : savedAccounts();
  if (saved.length) saved.forEach((a) => addRow(a.platform, a.user));
  else addRow();
}
