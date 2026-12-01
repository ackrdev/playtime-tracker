// Source Fortnite : fortnite-api.com (non officielle), clé gratuite dans le secret FORTNITE_API_KEY.
// Donne les minutes jouées en Battle Royale (toutes plateformes du compte Epic confondues).
// Les autres modes (Créatif, LEGO, Festival, Rocket Racing…) ne sont pas comptés : Epic ne les publie pas.
// Accepte un pseudo Epic, ou le pseudo PlayStation / Xbox d'un compte jamais relié à Epic.

import { SourceError } from "../errors.js";

const API = "https://fortnite-api.com/v2/stats/br/v2";
const ACCOUNT_TYPES = ["epic", "psn", "xbl"];

async function query(params, env) {
  const res = await fetch(`${API}?${new URLSearchParams({ timeWindow: "lifetime", ...params })}`, {
    headers: { Authorization: env.FORTNITE_API_KEY, "User-Agent": "playtime-tracker" },
  });
  if (res.status === 401) {
    console.error("fortnite-api.com : clé refusée (secret FORTNITE_API_KEY)");
    throw new SourceError("config", "Fortnite est momentanément indisponible sur ce site (clé refusée), réessaie plus tard", 503);
  }
  if (res.status === 429) throw new SourceError("rate_limited", "Trop de recherches Fortnite en ce moment, réessaie dans quelques minutes", 429);
  if (res.status >= 500) throw new SourceError("upstream", "Les serveurs Fortnite ne répondent pas, réessaie plus tard", 502);
  return { status: res.status, body: await res.json().catch(() => null) };
}

const unavailable = () => new SourceError("config", "Fortnite est momentanément indisponible sur ce site (clé absente), réessaie plus tard", 503);

async function fetchPlaytime(user, env) {
  if (!env.FORTNITE_API_KEY) throw unavailable();
  const name = user.trim();
  if (!name || name.length > 40) throw new SourceError("bad_user", "Pseudo Epic invalide");

  // Pseudo Epic d'abord ; à défaut, compte console jamais relié à Epic.
  let privateFound = false;
  for (const accountType of ACCOUNT_TYPES) {
    const { status, body } = await query({ name, accountType }, env);
    if (status === 403) {
      privateFound = true;
      break;
    }
    if (status !== 200 || !body?.data) continue;

    const { account, stats } = body.data;
    const minutes = Number(stats?.all?.overall?.minutesPlayed) || 0;
    return {
      platform: "fortnite",
      account: { id: account?.id || name, name: account?.name || name, avatar: null, url: null },
      games: minutes > 0 ? [{ id: "fortnite", name: "Fortnite", minutes, icon: null }] : [],
    };
  }

  if (privateFound) {
    throw new SourceError(
      "private",
      `Les statistiques Fortnite de « ${name} » sont privées. Dans le jeu : Paramètres → Compte et confidentialité → active l'affichage public de tes statistiques.`,
      403,
    );
  }
  throw new SourceError("not_found", "Pseudo Epic introuvable. Utilise ton nom d'affichage Epic Games (visible en haut à droite dans Fortnite).", 404);
}

export default { fetchPlaytime };
