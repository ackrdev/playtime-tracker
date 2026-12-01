// Récap à partager : image 1080×1350 dessinée directement sur un canvas.
// Pas de capture d'écran HTML : les jaquettes viennent d'autres domaines et rendraient l'image
// inexportable. On ne dessine donc que du texte, des formes et les logos des plateformes.

import { platformPath } from "./icons.js?v=__VERSION__";

const W = 1080;
const H = 1350;
const PAD = 80;

// Espace insécable normale : l'espace fine du français est absente de certaines polices sur canvas.
const fmt = (n) => n.toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0");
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
  ctx.fillText("Playtime Tracker", PAD + 76, 99);

  // Grand total
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c.muted;
  ctx.font = `600 28px ${body}`;
  ctx.fillText("MES HEURES DE JEU", PAD, 230);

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
  ctx.fillText("heures", PAD + tw + 18, 410);

  const games = byGame.filter((g) => g.minutes > 0);
  ctx.font = `400 32px ${body}`;
  ctx.fillStyle = c.muted;
  const days = Math.round(total / 60 / 24);
  ctx.fillText(
    `≈ ${fmt(days)} jour${days > 1 ? "s" : ""} · ${fmt(games.length)} jeu${games.length > 1 ? "x" : ""} · ${byPlatform.length} plateforme${byPlatform.length > 1 ? "s" : ""}`,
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
    const value = `${fmt(hours(p.minutes))} h · ${Math.round((p.minutes / sum) * 100)} %`;
    ctx.textAlign = "right";
    ctx.fillText(value, lx + barW / 2 - 30, ly);
    ctx.textAlign = "left";
  });
  const legendRows = Math.ceil(Math.min(items.length, 6) / 2);

  // Top 5
  let y = barY + 80 + legendRows * 46 + 40;
  ctx.fillStyle = c.muted;
  ctx.font = `600 28px ${body}`;
  ctx.fillText("MES JEUX LES PLUS JOUÉS", PAD, y);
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
    const label = "Genres favoris : ";
    ctx.fillText(label, PAD, y + 30);
    ctx.fillStyle = c.text;
    ctx.font = `600 30px ${body}`;
    ctx.fillText(fit(ctx, genres.slice(0, 3).join(" · "), barW - ctx.measureText(label).width), PAD + ctx.measureText(label).width + 4, y + 30);
  }

  // Pied
  ctx.fillStyle = c.muted;
  ctx.font = `400 26px ${body}`;
  const lead = "Calcule les tiennes : ";
  ctx.fillText(lead, PAD, H - 44);
  const leadW = ctx.measureText(lead).width;
  ctx.fillStyle = c.accent;
  ctx.font = `600 26px ${body}`;
  ctx.fillText(url, PAD + leadW, H - 44);

  return canvas;
}

// Fenêtre d'aperçu : image + télécharger / partager
export async function openRecap(data) {
  const dialog = document.querySelector("#recap-dialog");
  const img = dialog.querySelector("img");
  const status = dialog.querySelector(".recap-status");
  img.removeAttribute("src");
  status.textContent = "Création de l'image…";
  dialog.showModal();

  const canvas = await drawRecap(data);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  const objectUrl = URL.createObjectURL(blob);
  img.src = objectUrl;
  status.textContent = "";

  const file = new File([blob], "mes-heures-de-jeu.png", { type: "image/png" });
  const download = dialog.querySelector(".recap-download");
  download.href = objectUrl;
  download.download = file.name;

  const share = dialog.querySelector(".recap-share");
  share.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
  share.onclick = async () => {
    try {
      await navigator.share({ files: [file], title: "Mes heures de jeu", text: `${fmt(hours(data.total))} heures de jeu au total 🎮` });
    } catch {
      // partage annulé
    }
  };
  dialog.addEventListener("close", () => setTimeout(() => URL.revokeObjectURL(objectUrl), 1000), { once: true });
}
