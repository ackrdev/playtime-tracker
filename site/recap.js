// Récap à partager : image 1080×1350 dessinée directement sur un canvas.
// Pas de capture d'écran HTML : les jaquettes viennent d'autres domaines et rendraient l'image
// inexportable. On ne dessine donc que du texte, des formes et les logos des plateformes.

import { platformPath } from "./icons.js?v=__VERSION__";
import { t, LOCALE } from "./i18n.js?v=__VERSION__";

const W = 1080;
const H = 1350;
const PAD = 80;

// Espace insécable normale : l'espace fine du français est absente de certaines polices sur canvas.
const fmt = (n) => n.toLocaleString(LOCALE).replace(/\u202f/g, "\u00a0");
const hours = (minutes) => Math.round(minutes / 60);

// L'image garde toujours les couleurs du thème sombre, quel que soit le thème du site.
const DARK = {
  "--bg": "#0f1117", "--card": "#181b24", "--border": "#2a2f3d", "--text": "#e8eaf0", "--muted": "#8b91a3",
  "--accent": "#338ced", "--accent-2": "#00a888",
  "--pf-steam": "#338ced", "--pf-overwatch": "#e76624", "--pf-psn": "#00a888", "--pf-xbox": "#d28e05", "--pf-riot": "#e24d8b", "--pf-fortnite": "#0aac23",
};

function css(name, fallback) {
  return DARK[name] || fallback;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Coupe un texte trop long avec « … »
function fit(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) t = t.slice(0, -1);
  return t.trimEnd() + "…";
}

function drawIcon(ctx, id, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(platformPath(id)));
  ctx.restore();
}

function drawLogo(ctx, x, y, size, accent) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 32, size / 32);
  ctx.fillStyle = accent;
  roundRect(ctx, 0, 0, 32, 32, 8);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(16, 17, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.stroke(new Path2D("M16 12v5l3 2M13 5h6"));
  ctx.restore();
}

export async function drawRecap({ total, byPlatform, byGame, genres, platforms, url }) {
  await Promise.all([
    document.fonts.load('700 200px "Space Grotesk"'),
    document.fonts.load('500 32px "Space Grotesk"'),
    document.fonts.load('400 32px "Inter"'),
    document.fonts.load('600 32px "Inter"'),
  ]).catch(() => {});

  const c = {
    bg: css("--bg", "#0f1117"),
    card: css("--card", "#181b24"),
    border: css("--border", "#2a2f3d"),
    text: css("--text", "#e8eaf0"),
    muted: css("--muted", "#8b91a3"),
    accent: css("--accent", "#338ced"),
    accent2: css("--accent-2", "#00a888"),
    gold: "#f2c94c",
  };
  const pf = (id) => css(`--pf-${id}`, c.accent);
  const display = '"Space Grotesk", "Inter", system-ui, sans-serif';
  const body = '"Inter", system-ui, sans-serif';

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Fond : dégradés lumineux + trame de points
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, color] of [[150, -80, 700, c.accent], [1000, 60, 600, c.accent2], [540, 1500, 700, c.accent]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color + "40");
    g.addColorStop(1, color + "00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = c.text + "14";
  for (let y = 20; y < H; y += 30) for (let x = 20; x < W; x += 30) ctx.fillRect(x, y, 2, 2);

  // En-tête
  drawLogo(ctx, PAD, 70, 56, c.accent);
  ctx.fillStyle = c.text;
  ctx.font = `700 34px ${display}`;
  ctx.textBaseline = "middle";
  ctx.fillText("HoursPlayed", PAD + 76, 99);

  // Grand total
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c.muted;
  ctx.font = `600 28px ${body}`;
  ctx.fillText(t("recap.kicker"), PAD, 230);

  const totalText = fmt(hours(total));
  ctx.font = `700 190px ${display}`;
  const tw = ctx.measureText(totalText).width;
  const grad = ctx.createLinearGradient(PAD, 0, PAD + tw, 0);
  grad.addColorStop(0, c.text);
  grad.addColorStop(1, "#c9d6ff");
  ctx.fillStyle = grad;
  ctx.fillText(totalText, PAD - 6, 410);
  ctx.font = `500 52px ${display}`;
  ctx.fillStyle = c.accent2;
  ctx.fillText(t("recap.hours"), PAD + tw + 18, 410);

  const games = byGame.filter((g) => g.minutes > 0);
  ctx.font = `400 32px ${body}`;
  ctx.fillStyle = c.muted;
  const days = Math.round(total / 60 / 24);
  ctx.fillText(
    t("recap.sub", days, games.length, byPlatform.length),
    PAD,
    470,
  );

  // Répartition par plateforme (ordre fixe des plateformes)
  const order = platforms.map((p) => p.id);
  const items = [...byPlatform].sort((a, b) => order.indexOf(a.platform) - order.indexOf(b.platform));
  const sum = items.reduce((acc, p) => acc + p.minutes, 0) || 1;
  const barY = 530;
  const barW = W - PAD * 2;
  const gap = items.length > 1 ? 4 : 0;
  let x = PAD;
  const usable = barW - gap * (items.length - 1);
  ctx.save();
  roundRect(ctx, PAD, barY, barW, 26, 13);
  ctx.clip();
  for (const p of items) {
    const w = Math.max(6, (p.minutes / sum) * usable);
    ctx.fillStyle = pf(p.platform);
    ctx.fillRect(x, barY, w, 26);
    x += w + gap;
  }
  ctx.restore();

  // Légende sous la barre (2 colonnes)
  ctx.font = `500 28px ${body}`;
  items.slice(0, 6).forEach((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const lx = PAD + col * (barW / 2);
    const ly = barY + 80 + row * 46;
    drawIcon(ctx, p.platform, lx, ly - 24, 30, pf(p.platform));
    ctx.fillStyle = c.text;
    const label = platforms.find((q) => q.id === p.platform)?.label || p.platform;
    ctx.fillText(label, lx + 44, ly);
    ctx.fillStyle = c.muted;
    const value = `${fmt(hours(p.minutes))} h · ${Math.round((p.minutes / sum) * 100)}${LOCALE === "fr-FR" ? "\u00a0%" : "%"}`;
    ctx.textAlign = "right";
    ctx.fillText(value, lx + barW / 2 - 30, ly);
    ctx.textAlign = "left";
  });
  const legendRows = Math.ceil(Math.min(items.length, 6) / 2);

  // Top 5
  let y = barY + 80 + legendRows * 46 + 40;
  ctx.fillStyle = c.muted;
  ctx.font = `600 28px ${body}`;
  ctx.fillText(t("recap.top"), PAD, y);
  y += 30;
  const top = games.slice(0, 5);
  const rowH = 72;
  top.forEach((g, i) => {
    const ry = y + i * (rowH + 8);
    ctx.fillStyle = c.card + "e6";
    roundRect(ctx, PAD, ry, barW, rowH, 18);
    ctx.fill();
    ctx.strokeStyle = i === 0 ? c.gold + "aa" : c.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textBaseline = "middle";
    ctx.fillStyle = i === 0 ? c.gold : c.muted;
    ctx.font = `700 34px ${display}`;
    ctx.fillText(`#${i + 1}`, PAD + 24, ry + rowH / 2);

    ctx.textAlign = "right";
    ctx.fillStyle = c.text;
    ctx.font = `700 38px ${display}`;
    const hText = `${fmt(hours(g.minutes))} h`;
    ctx.fillText(hText, W - PAD - 24, ry + rowH / 2);
    const hW = ctx.measureText(hText).width;
    ctx.textAlign = "left";

    const ids = [...g.platforms];
    const iconsW = ids.length * 34;
    ids.forEach((id, k) => drawIcon(ctx, id, W - PAD - 24 - hW - 24 - iconsW + k * 34, ry + rowH / 2 - 13, 26, pf(id)));

    ctx.fillStyle = c.text;
    ctx.font = `600 32px ${body}`;
    const nameX = PAD + 100;
    ctx.fillText(fit(ctx, g.name, W - PAD - 24 - hW - 24 - iconsW - 16 - nameX), nameX, ry + rowH / 2);
    ctx.textBaseline = "alphabetic";
  });
  y += top.length * (rowH + 8) + 14;

  // Genres favoris
  if (genres?.length) {
    ctx.font = `400 30px ${body}`;
    ctx.fillStyle = c.muted;
    const label = t("recap.genres");
    ctx.fillText(label, PAD, y + 30);
    ctx.fillStyle = c.text;
    ctx.font = `600 30px ${body}`;
    ctx.fillText(fit(ctx, genres.slice(0, 3).join(" · "), barW - ctx.measureText(label).width), PAD + ctx.measureText(label).width + 4, y + 30);
  }

  // Pied
  ctx.fillStyle = c.muted;
  ctx.font = `400 26px ${body}`;
  const lead = t("recap.cta");
  ctx.fillText(lead, PAD, H - 44);
  const leadW = ctx.measureText(lead).width;
  ctx.fillStyle = c.accent;
  ctx.font = `600 26px ${body}`;
  ctx.fillText(url, PAD + leadW, H - 44);

  return canvas;
}

// Fenêtre d'aperçu : image + télécharger / partager
// ---------- Wrapped de l'année : format story 1080×1920 ----------
// Les plateformes ne publient pas d'heures par année : on montre les jeux LANCÉS dans l'année
// (date de dernière partie) et leurs heures cumulées depuis toujours, en le disant clairement.

export function wrappedStats(byGame, year) {
  const games = byGame.filter((g) => g.minutes > 0 && g.lastPlayed && new Date(g.lastPlayed).getUTCFullYear() === year);
  const minutes = games.reduce((acc, g) => acc + g.minutes, 0);
  const platforms = [...new Set(games.flatMap((g) => [...g.platforms]))];
  return { games, minutes, platforms };
}

export async function drawWrapped({ total, byGame, genres, platforms, url, year }) {
  await Promise.all([
    document.fonts.load('700 300px "Space Grotesk"'),
    document.fonts.load('400 32px "Inter"'),
    document.fonts.load('600 32px "Inter"'),
  ]).catch(() => {});
  const SW = 1080;
  const SH = 1920;
  const P = 90;
  const c = { bg: "#0b0d14", text: "#f1f3f8", muted: "#9aa1b4", card: "#161a26", border: "#2a2f3d", gold: "#f2c94c", a: "#338ced", b: "#00a888", m: "#e24d8b" };
  const display = '"Space Grotesk", "Inter", system-ui, sans-serif';
  const body = '"Inter", system-ui, sans-serif';
  const pf = (id) => css(`--pf-${id}`, c.a);
  const stats = wrappedStats(byGame, year);

  const canvas = document.createElement("canvas");
  canvas.width = SW;
  canvas.height = SH;
  const ctx = canvas.getContext("2d");

  // Fond festif : halos colorés + confettis
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, SW, SH);
  for (const [x, y, rad, col] of [[100, 120, 900, c.a], [1050, 520, 800, c.m], [200, 1500, 900, c.b], [1000, 1900, 700, c.a]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, col + "55");
    g.addColorStop(1, col + "00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SW, SH);
  }
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) {
    ctx.save();
    ctx.translate(rnd() * SW, rnd() * SH);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = [c.a, c.b, c.m, c.gold][i % 4] + "70";
    ctx.fillRect(-6, -2, 12, 4);
    ctx.restore();
  }

  // En-tête
  drawLogo(ctx, P, 90, 64, c.a);
  ctx.textBaseline = "middle";
  ctx.fillStyle = c.text;
  ctx.font = `700 38px ${display}`;
  ctx.fillText("HoursPlayed", P + 86, 123);

  // Grande année
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c.muted;
  ctx.font = `600 34px ${body}`;
  ctx.fillText(t("wrapped.kicker"), P, 300);
  ctx.font = `700 300px ${display}`;
  const yearGrad = ctx.createLinearGradient(P, 0, SW - P, 0);
  yearGrad.addColorStop(0, c.a);
  yearGrad.addColorStop(0.5, c.m);
  yearGrad.addColorStop(1, c.gold);
  ctx.fillStyle = yearGrad;
  ctx.fillText(String(year), P - 10, 540);

  // Chiffres clés de l'année
  const block = (y, value, label) => {
    // Le libellé doit tenir en entier : le chiffre rétrécit si besoin (110px → 70px)
    ctx.font = `500 34px ${body}`;
    const labelW = ctx.measureText(label).width;
    let size = 110;
    for (; size > 70; size -= 4) {
      ctx.font = `700 ${size}px ${display}`;
      if (ctx.measureText(value).width + 24 + labelW <= SW - P * 2) break;
    }
    ctx.fillStyle = c.text;
    ctx.font = `700 ${size}px ${display}`;
    ctx.fillText(value, P, y);
    const w = ctx.measureText(value).width;
    ctx.fillStyle = c.muted;
    ctx.font = `500 34px ${body}`;
    ctx.fillText(fit(ctx, label, SW - P * 2 - w - 24), P + w + 24, y - 8);
  };
  const hasYear = stats.games.length > 0;
  if (hasYear) {
    block(690, fmt(stats.games.length), t("wrapped.games", stats.games.length));
    block(820, `${fmt(hours(stats.minutes))} h`, t("wrapped.hoursOn"));
  } else {
    block(690, `${fmt(hours(total))} h`, t("wrapped.lifetime"));
  }

  // Top 5 de l'année (ou de toujours à défaut)
  const top = (hasYear ? stats.games : byGame.filter((g) => g.minutes > 0)).slice(0, 5);
  let y = 910;
  ctx.fillStyle = c.muted;
  ctx.font = `600 30px ${body}`;
  ctx.fillText(hasYear ? t("wrapped.top", year) : t("recap.top"), P, y);
  y += 28;
  const rowH = 90;
  top.forEach((g, i) => {
    const ry = y + i * (rowH + 10);
    ctx.fillStyle = c.card + "e6";
    roundRect(ctx, P, ry, SW - P * 2, rowH, 22);
    ctx.fill();
    ctx.strokeStyle = i === 0 ? c.gold + "bb" : c.border;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = "middle";
    ctx.fillStyle = i === 0 ? c.gold : c.muted;
    ctx.font = `700 40px ${display}`;
    ctx.fillText(`#${i + 1}`, P + 28, ry + rowH / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = c.text;
    ctx.font = `700 42px ${display}`;
    const hText = `${fmt(hours(g.minutes))} h`;
    ctx.fillText(hText, SW - P - 28, ry + rowH / 2);
    const hW = ctx.measureText(hText).width;
    ctx.textAlign = "left";
    const ids = [...g.platforms];
    const iconsW = ids.length * 40;
    ids.forEach((id, k) => drawIcon(ctx, id, SW - P - 28 - hW - 28 - iconsW + k * 40, ry + rowH / 2 - 15, 30, pf(id)));
    ctx.fillStyle = c.text;
    ctx.font = `600 36px ${body}`;
    const nameX = P + 120;
    ctx.fillText(fit(ctx, g.name, SW - P - 28 - hW - 28 - iconsW - 20 - nameX), nameX, ry + rowH / 2);
    ctx.textBaseline = "alphabetic";
  });
  y += top.length * (rowH + 10) + 50;

  // Genre favori, plateformes de l'année, total depuis toujours
  const line = (label, value, yy) => {
    ctx.fillStyle = c.muted;
    ctx.font = `400 34px ${body}`;
    ctx.fillText(label, P, yy);
    const lw = ctx.measureText(label).width;
    ctx.fillStyle = c.text;
    ctx.font = `600 34px ${body}`;
    ctx.fillText(fit(ctx, value, SW - P * 2 - lw - 8), P + lw + 8, yy);
  };
  if (genres?.length) {
    line(t("wrapped.genre"), genres[0], y);
    y += 62;
  }
  const yearPlatforms = hasYear ? stats.platforms : [];
  if (yearPlatforms.length) {
    ctx.fillStyle = c.muted;
    ctx.font = `400 34px ${body}`;
    const label = t("wrapped.platforms");
    ctx.fillText(label, P, y);
    let x = P + ctx.measureText(label).width + 14;
    for (const id of yearPlatforms) {
      drawIcon(ctx, id, x, y - 30, 38, pf(id));
      x += 52;
    }
    y += 62;
  }
  const days = Math.round(total / 60 / 24);
  line(t("wrapped.allTime"), t("wrapped.allTimeValue", fmt(hours(total)), fmt(days)), y);

  // Pied : appel à l'action + précision honnête
  ctx.fillStyle = c.text;
  ctx.font = `700 46px ${display}`;
  ctx.fillText(t("wrapped.cta"), P, SH - 160);
  ctx.fillStyle = c.a;
  ctx.font = `700 46px ${display}`;
  ctx.fillText(url, P, SH - 102);
  if (hasYear) {
    ctx.fillStyle = c.muted;
    ctx.font = `400 24px ${body}`;
    ctx.fillText(fit(ctx, t("wrapped.note"), SW - P * 2), P, SH - 50);
  }
  return canvas;
}

export async function openRecap(data, kind = "recap") {
  const dialog = document.querySelector("#recap-dialog");
  const img = dialog.querySelector("img");
  const status = dialog.querySelector(".recap-status");
  img.removeAttribute("src");
  img.style.aspectRatio = kind === "wrapped" ? "1080 / 1920" : "1080 / 1350";
  status.textContent = t("recap.creating");
  dialog.showModal();

  const canvas = kind === "wrapped" ? await drawWrapped(data) : await drawRecap(data);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  const objectUrl = URL.createObjectURL(blob);
  img.src = objectUrl;
  status.textContent = "";

  const file = new File([blob], kind === "wrapped" ? t("wrapped.file", data.year) : t("recap.file"), { type: "image/png" });
  const download = dialog.querySelector(".recap-download");
  download.href = objectUrl;
  download.download = file.name;

  const share = dialog.querySelector(".recap-share");
  share.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
  share.onclick = async () => {
    try {
      const text = kind === "wrapped" ? t("wrapped.shareText", data.year) : t("recap.shareText", fmt(hours(data.total)));
      await navigator.share({ files: [file], title: t("share.title"), text });
    } catch {
      // partage annulé
    }
  };
  dialog.addEventListener("close", () => setTimeout(() => URL.revokeObjectURL(objectUrl), 1000), { once: true });
}
