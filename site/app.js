import { RELAY_URL, PLATFORMS } from "./config.js";

const $ = (sel) => document.querySelector(sel);
const platformById = Object.fromEntries(PLATFORMS.map((p) => [p.id, p]));
const DEMO = new URLSearchParams(location.search).has("demo");
const GAMES_SHOWN = 50;

const hours = (minutes) => Math.round(minutes / 60);
const fmt = (n) => n.toLocaleString("fr-FR");

// ---------- Formulaire ----------

function addRow(platform = "steam", user = "") {
  const row = $("#account-row").content.firstElementChild.cloneNode(true);
  const select = row.querySelector("select");
  for (const p of PLATFORMS) {
    const opt = new Option(p.available ? p.label : `${p.label} (bientôt)`, p.id);
    opt.disabled = !p.available;
    select.add(opt);
  }
  select.value = platformById[platform]?.available ? platform : "steam";
  const input = row.querySelector("input");
  input.value = user;
  const sync = () => {
    const p = platformById[select.value];
    input.placeholder = p.placeholder;
    row.querySelector(".help").textContent = p.help || "";
  };
  select.addEventListener("change", sync);
  row.querySelector(".remove").addEventListener("click", () => {
    row.remove();
    if (!$("#accounts").children.length) addRow();
  });
  sync();
  $("#accounts").append(row);
  return input;
}

function readAccounts() {
  return [...document.querySelectorAll(".account-row")]
    .map((row) => ({ platform: row.querySelector("select").value, user: row.querySelector("input").value.trim() }))
    .filter((a) => a.user);
}

// Les comptes sont stockés dans l'URL (#steam=pseudo&steam=autre) → lien partageable, rien côté serveur.
function accountsFromHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  return [...params].filter(([p, u]) => platformById[p]?.available && u).map(([platform, user]) => ({ platform, user }));
}

function accountsToHash(accounts) {
  const params = new URLSearchParams();
  for (const a of accounts) params.append(a.platform, a.user);
  return "#" + params.toString();
}

// ---------- Récupération ----------

async function fetchAccount({ platform, user }) {
  if (DEMO) return demoData(platform, user);
  const res = await fetch(`${RELAY_URL}/api/${platform}?user=${encodeURIComponent(user)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Erreur ${res.status}`);
  return body;
}

// ---------- Agrégation ----------

function aggregate(results) {
  const byPlatform = new Map();
  const byAccount = [];
  const byGame = new Map();
  let total = 0;

  for (const r of results) {
    const label = platformById[r.platform]?.label || r.platform;
    const accountMinutes = r.games.reduce((s, g) => s + g.minutes, 0);
    total += accountMinutes;
    byPlatform.set(label, (byPlatform.get(label) || 0) + accountMinutes);
    byAccount.push({ label: `${r.account.name} · ${label}`, minutes: accountMinutes });

    for (const g of r.games) {
      // Même jeu sur plusieurs comptes ou plateformes → fusionné par nom.
      const key = g.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      const entry = byGame.get(key) || { name: g.name, icon: g.icon, minutes: 0, platforms: new Set() };
      entry.minutes += g.minutes;
      entry.platforms.add(label);
      entry.icon ||= g.icon;
      byGame.set(key, entry);
    }
  }

  const sortDesc = (arr) => arr.sort((a, b) => b.minutes - a.minutes);
  return {
    total,
    byPlatform: sortDesc([...byPlatform].map(([label, minutes]) => ({ label, minutes }))),
    byAccount: sortDesc(byAccount),
    byGame: sortDesc([...byGame.values()]),
  };
}

// ---------- Affichage ----------

function renderBars(container, items) {
  const max = Math.max(1, ...items.map((i) => i.minutes));
  container.replaceChildren(
    ...items.map((i) => {
      const row = document.createElement("div");
      row.className = "bar";
      row.innerHTML = `<span class="bar-label"></span><span class="bar-track"><span class="bar-fill"></span></span><span class="bar-value"></span>`;
      row.querySelector(".bar-label").textContent = i.label;
      row.querySelector(".bar-fill").style.width = `${(i.minutes / max) * 100}%`;
      row.querySelector(".bar-value").textContent = `${fmt(hours(i.minutes))} h`;
      return row;
    }),
  );
}

let allGames = [];

function renderGames() {
  const q = $("#game-filter").value.trim().toLowerCase();
  const list = allGames.filter((g) => !q || g.name.toLowerCase().includes(q));
  $("#games").replaceChildren(
    ...list.slice(0, GAMES_SHOWN).map((g) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td class="game"><img alt="" loading="lazy"><span></span></td><td class="muted"></td><td class="num"></td>`;
      const img = tr.querySelector("img");
      if (g.icon) img.src = g.icon;
      else img.remove();
      tr.querySelector(".game span").textContent = g.name;
      tr.children[1].textContent = [...g.platforms].join(", ");
      tr.children[2].textContent = fmt(Math.round((g.minutes / 60) * 10) / 10);
      return tr;
    }),
  );
  $("#games-more").textContent =
    list.length > GAMES_SHOWN ? `${list.length - GAMES_SHOWN} autres jeux — utilise le filtre pour les retrouver.` : "";
}

function renderStatuses(accounts, outcomes) {
  $("#statuses").replaceChildren(
    ...outcomes.map((o, i) => {
      const a = accounts[i];
      const div = document.createElement("div");
      const label = platformById[a.platform].label;
      if (o.status === "fulfilled") {
        div.className = "status ok";
        div.textContent = `✓ ${label} « ${a.user} » : ${o.value.games.length} jeux joués`;
      } else {
        div.className = "status error";
        div.textContent = `✕ ${label} « ${a.user} » : ${o.reason.message}`;
      }
      return div;
    }),
  );
}

async function run(accounts) {
  if (!accounts.length) return;
  history.replaceState(null, "", location.pathname + location.search + accountsToHash(accounts));

  const button = $("#submit");
  button.disabled = true;
  button.textContent = "Recherche en cours…";
  $("#results").hidden = false;
  $("#statuses").innerHTML = `<div class="status">Interrogation des plateformes…</div>`;

  try {
    const outcomes = await Promise.allSettled(accounts.map(fetchAccount));
    renderStatuses(accounts, outcomes);
    const results = outcomes.filter((o) => o.status === "fulfilled").map((o) => o.value);
    const data = aggregate(results);

    $("#total-hours").textContent = fmt(hours(data.total));
    $("#total-sub").textContent =
      `${data.byGame.length} jeux · ${results.length} compte${results.length > 1 ? "s" : ""} · ≈ ${fmt(Math.round(data.total / 60 / 24))} jours`;
    renderBars($("#by-platform"), data.byPlatform);
    renderBars($("#by-account"), data.byAccount);
    allGames = data.byGame;
    renderGames();
  } finally {
    button.disabled = false;
    button.textContent = "Calculer mes heures";
  }
}

// ---------- Démo (?demo dans l'URL) : données fictives, sans relais ----------

function demoData(platform, user) {
  const names = ["Portal 2", "Hades", "Stardew Valley", "Counter-Strike 2", "Elden Ring", "Celeste", "Factorio"];
  let seed = [...user].reduce((s, c) => s + c.charCodeAt(0), 0);
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  return new Promise((resolve) =>
    setTimeout(() => resolve({
      platform,
      account: { id: user, name: user },
      games: names.filter(() => rand() > 0.3).map((name, i) => ({ id: String(i), name, minutes: Math.round(rand() * 30000) })),
    }), 300),
  );
}

// ---------- Initialisation ----------

$("#add-account").addEventListener("click", () => addRow().focus());
$("#accounts-form").addEventListener("submit", (e) => {
  e.preventDefault();
  run(readAccounts());
});
$("#game-filter").addEventListener("input", renderGames);
$("#share").addEventListener("click", async () => {
  await navigator.clipboard.writeText(location.href);
  $("#share").textContent = "Lien copié ✓";
  setTimeout(() => ($("#share").textContent = "Copier le lien de partage"), 2000);
});

if (!RELAY_URL && !DEMO) {
  const w = $("#relay-warning");
  w.hidden = false;
  w.innerHTML = `Le relais n'est pas encore configuré (<code>site/config.js</code>). <a href="?demo">Voir la démo avec des données fictives</a>.`;
}

const initial = accountsFromHash();
if (initial.length) {
  initial.forEach((a) => addRow(a.platform, a.user));
  run(initial);
} else {
  addRow();
}
