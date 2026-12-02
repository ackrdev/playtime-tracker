// Traductions du site (français / anglais).
// Langue : ?lang=en|fr dans l'adresse, sinon le dernier choix, sinon la langue du navigateur.
// Changer de langue recharge la page (les résultats reviennent du cache du relais).

const SUPPORTED = ["fr", "en"];

function detect() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (SUPPORTED.includes(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem("lang");
    if (SUPPORTED.includes(saved)) return saved;
  } catch {}
  return (navigator.language || "en").toLowerCase().startsWith("fr") ? "fr" : "en";
}

export const LANG = detect();
export const LOCALE = LANG === "fr" ? "fr-FR" : "en-US";

const s = (n) => (n > 1 ? "s" : "");

const DICT = {
  fr: {
    "doc.title": "HoursPlayed — toutes tes heures de jeu",
    "hero.title1": "Toutes tes heures de jeu,",
    "hero.title2": "en un seul total.",
    "hero.lead": "Tape tes pseudos Steam, PlayStation, Xbox, Overwatch ou Fortnite : on additionne tout, par plateforme, par compte et par jeu.",
    "hero.p1": "Aucun compte à créer",
    "hero.p2": "Seulement tes pseudos",
    "hero.p3": "Lien à partager",
    "form.title": "Tes comptes",
    "form.add": "+ Ajouter un compte",
    "form.submit": "Calculer mes heures",
    "form.searching": "Recherche en cours…",
    "form.platform": "Plateforme",
    "form.user": "Pseudo",
    "form.remove": "Retirer ce compte",
    "form.soon": (l) => `${l} (bientôt)`,
    "total.label": "heures de jeu au total",
    "total.sub": (n) => `sur ${n} compte${s(n)}`,
    "total.recap": "Créer mon image récap",
    "total.share": "Partager le lien",
    "total.copied": "Lien copié ✓",
    "total.copyPrompt": "Copie ce lien :",
    "share.title": "Mes heures de jeu",
    "share.text": (h) => `${h} heures de jeu au total`,
    "card.results": "Résultats",
    "next.title": (g) => `Ton prochain jeu ? Des jeux « ${g} » auxquels tu n'as pas encore joué`,
    "next.disclosure": "Liens affiliés : le site touche une petite commission sur un achat, sans surcoût pour toi.",
    "donate.cta": "☕ Soutenir HoursPlayed",
    "footer.donate": "☕ Soutenir le site",
    "wrapped.banner": (y) => `Nouveau : ton Wrapped ${y} est là`,
    "wrapped.button": (y) => `🎉 Mon Wrapped ${y}`,
    "wrapped.kicker": "MON ANNÉE DE JEU",
    "wrapped.games": (n) => `jeu${n > 1 ? "x" : ""} lancé${n > 1 ? "s" : ""} cette année`,
    "wrapped.hoursOn": "au compteur de ces jeux*",
    "wrapped.lifetime": "de jeu au total",
    "wrapped.top": (y) => `MES JEUX DE ${y}`,
    "wrapped.genre": "Genre favori : ",
    "wrapped.platforms": "Joué sur : ",
    "wrapped.allTime": "Depuis toujours : ",
    "wrapped.allTimeValue": (h, d) => `${h} h, soit ≈ ${d} jours`,
    "wrapped.cta": "Fais le tien :",
    "wrapped.note": "* Heures cumulées depuis toujours sur les jeux lancés cette année.",
    "wrapped.file": (y) => `mon-wrapped-${y}.png`,
    "wrapped.shareText": (y) => `Mon Wrapped ${y} des jeux vidéo 🎮`,
    "support.title": "Tu aimes HoursPlayed ?",
    "support.text": "Le site est gratuit, sans pub et sans compte. Un café aide à payer les serveurs et les clés d'API des plateformes.",
    "support.cta": "☕ Offrir un café",
    "footer.legal": "Mentions légales et confidentialité",
    "card.platform": "Par plateforme",
    "card.top": "Tes jeux les plus joués",
    "card.account": "Par compte",
    "card.genre": "Par genre",
    "card.games": "Par jeu",
    "games.filter": "Filtrer les jeux…",
    "games.all": "Toutes",
    "games.th.game": "Jeu",
    "games.th.platforms": "Plateformes",
    "games.th.hours": "Heures",
    "games.more": (n) => `${n} autres jeux — utilise le filtre pour les retrouver.`,
    "games.overlap": (names) =>
      `${names} : le compte du jeu compte déjà le temps joué sur toutes les plateformes. ` +
      "Pour ne pas compter deux fois, on garde la valeur la plus haute entre ce compte et la somme des plateformes, au lieu de les additionner.",
    "stats.days": (n) => `jour${s(n)} entiers`,
    "stats.games": (n) => `jeu${n > 1 ? "x" : ""} joué${s(n)}`,
    "stats.over100": "jeux à plus de 100 h",
    "stats.films": "films de 2 h",
    "podium.share": (p) => `${p} de ton temps`,
    "bar.games": (n) => `${n} jeu${n > 1 ? "x" : ""}`,
    "bar.dedup": (raw, dup) => ` — ${raw} h sur le compte, dont ${dup} h déjà comptées par tes autres plateformes`,
    "platform.note": (names) =>
      `* ${names} : seules les heures que tes autres plateformes n'ont pas déjà comptées sont ajoutées, ` +
      "pour que la somme des plateformes soit égale au grand total. Survole la ligne pour voir le détail.",
    "genres.note": (share, n) => `Basé sur ${share} % de tes heures (tes ${n} jeux les plus joués). Un jeu à plusieurs genres partage ses heures entre eux.`,
    "status.ok": (label, name, n, note) => `✓ ${label} « ${name} » : ${n} jeu${n > 1 ? "x" : ""} joué${s(n)}${note ? ` (${note})` : ""}`,
    "status.err": (label, name, msg) => `✕ ${label} « ${name} » : ${msg}`,
    "status.pending": (label, name) => `${label} « ${name} »…`,
    "account.selected": (name) => `✓ Compte sélectionné : ${name}`,
    "account.profile": "voir le profil",
    "picker.searching": (q) => `Recherche des comptes « ${q} »…`,
    "picker.blocked": (l) => `La recherche par pseudo ${l} est momentanément bloquée par ${l}.`,
    "picker.vanity": (q) => `Ce compte correspond à « ${q} » comme nom d'URL de profil. C'est le bon ?`,
    "picker.vanityFriend": (q) => `Ce compte correspond à « ${q} » comme nom d'URL de profil. C'est le bon ?`,
    "picker.retry": (q) => `Essayer quand même avec « ${q} »`,
    "picker.none": (l, q) => `Aucun compte ${l} trouvé pour « ${q} ». Vérifie l'orthographe.`,
    "picker.which": "Lequel est ton compte ?",
    "picker.whichFriend": "Lequel est son compte ?",
    "picker.friendsFirst": " (tes amis Steam en premier)",
    "picker.total": (n) => `${n} comptes portent ce nom.`,
    "cand.created": (y) => `compte créé en ${y}`,
    "cand.games": (n) => `${n} jeux`,
    "cand.private": "🔒 privé",
    "cand.choose": "Choisir ce compte",
    "cand.isPrivate": "Ce compte est privé : ses heures ne pourront pas être lues",
    "cand.steamFriend": "ton ami Steam",
    "compare.title": "Comparer avec un ami",
    "compare.lead": "Ajoute ses pseudos : totaux face à face, jeux en commun, qui domine sur chacun.",
    "compare.open": "Comparer avec un ami",
    "compare.submit": "Comparer",
    "compare.hours": "heures",
    "compare.tie": "Égalité parfaite !",
    "compare.more": (name, h) => `${name} a joué ${h} h de plus.`,
    "compare.played": "jeux joués",
    "compare.over100": "jeux à plus de 100 h",
    "compare.favHours": "heures sur le jeu préféré",
    "compare.fav": "jeu préféré",
    "compare.byPlatform": "Par plateforme",
    "compare.dedupTip": (counted, raw) => `${counted} h comptées sur ${raw} h : le reste est déjà compté par ses autres plateformes`,
    "compare.dedupNote":
      "* Fortnite / Overwatch : seules les heures que les autres plateformes du joueur n'ont pas déjà comptées sont ajoutées. Survole le chiffre pour le détail.",
    "compare.common": (n, me, a, them, b) => `${n} jeu${n > 1 ? "x" : ""} en commun · ${me} mène sur ${a}, ${them} sur ${b}`,
    "compare.noCommon": "Aucun jeu en commun… pour l'instant.",
    "compare.moreCommon": (n) => `+ ${n} autres jeux en commun.`,
    "theme.toLight": "Passer en thème clair",
    "theme.toDark": "Passer en thème sombre",
    "lang.switch": "English version",
    "relay.missing": 'Le relais n\'est pas encore configuré (<code>site/config.js</code>). <a href="?demo">Voir la démo avec des données fictives</a>.',
    "error.http": (n) => `Erreur ${n}`,
    "footer": "Seules les données publiques des plateformes sont utilisées. Les heures sont mises en cache 1 h.",
    "recap.dialog": "Ton récap en image",
    "recap.creating": "Création de l'image…",
    "recap.download": "Télécharger l'image",
    "recap.shareImg": "Partager l'image",
    "recap.close": "Fermer",
    "recap.kicker": "MES HEURES DE JEU",
    "recap.hours": "heures",
    "recap.sub": (d, g, p) => `≈ ${d} jour${s(d)} · ${g} jeu${g > 1 ? "x" : ""} · ${p} plateforme${s(p)}`,
    "recap.top": "MES JEUX LES PLUS JOUÉS",
    "recap.genres": "Genres favoris : ",
    "recap.cta": "Calcule les tiennes : ",
    "recap.file": "mes-heures-de-jeu.png",
    "recap.shareText": (h) => `${h} heures de jeu au total 🎮`,
  },
  en: {
    "doc.title": "HoursPlayed — all your gaming hours",
    "hero.title1": "All your gaming hours,",
    "hero.title2": "in one single total.",
    "hero.lead": "Type your Steam, PlayStation, Xbox, Overwatch or Fortnite usernames: we add it all up, by platform, by account and by game.",
    "hero.p1": "No sign-up",
    "hero.p2": "Just your usernames",
    "hero.p3": "Shareable link",
    "form.title": "Your accounts",
    "form.add": "+ Add an account",
    "form.submit": "Count my hours",
    "form.searching": "Searching…",
    "form.platform": "Platform",
    "form.user": "Username",
    "form.remove": "Remove this account",
    "form.soon": (l) => `${l} (soon)`,
    "total.label": "hours of gaming in total",
    "total.sub": (n) => `across ${n} account${s(n)}`,
    "total.recap": "Create my recap image",
    "total.share": "Share the link",
    "total.copied": "Link copied ✓",
    "total.copyPrompt": "Copy this link:",
    "share.title": "My gaming hours",
    "share.text": (h) => `${h} hours of gaming in total`,
    "card.results": "Results",
    "next.title": (g) => `Your next game? ${g} games you haven't played yet`,
    "next.disclosure": "Affiliate links: the site earns a small commission on purchases, at no extra cost to you.",
    "donate.cta": "☕ Support HoursPlayed",
    "footer.donate": "☕ Support the site",
    "wrapped.banner": (y) => `New: your ${y} Wrapped is here`,
    "wrapped.button": (y) => `🎉 My ${y} Wrapped`,
    "wrapped.kicker": "MY GAMING YEAR",
    "wrapped.games": (n) => `game${n > 1 ? "s" : ""} played this year`,
    "wrapped.hoursOn": "on the clock for these games*",
    "wrapped.lifetime": "of gaming in total",
    "wrapped.top": (y) => `MY ${y} GAMES`,
    "wrapped.genre": "Favorite genre: ",
    "wrapped.platforms": "Played on: ",
    "wrapped.allTime": "All time: ",
    "wrapped.allTimeValue": (h, d) => `${h} h, about ${d} days`,
    "wrapped.cta": "Make yours:",
    "wrapped.note": "* Lifetime hours on the games played this year.",
    "wrapped.file": (y) => `my-${y}-wrapped.png`,
    "wrapped.shareText": (y) => `My ${y} gaming Wrapped 🎮`,
    "support.title": "Enjoying HoursPlayed?",
    "support.text": "The site is free, ad-free and needs no account. A coffee helps pay for the servers and the platforms' API keys.",
    "support.cta": "☕ Buy me a coffee",
    "footer.legal": "Legal notice and privacy",
    "card.platform": "By platform",
    "card.top": "Your most played games",
    "card.account": "By account",
    "card.genre": "By genre",
    "card.games": "By game",
    "games.filter": "Filter games…",
    "games.all": "All",
    "games.th.game": "Game",
    "games.th.platforms": "Platforms",
    "games.th.hours": "Hours",
    "games.more": (n) => `${n} more games — use the filter to find them.`,
    "games.overlap": (names) =>
      `${names}: the game's own account already counts time played on every platform. ` +
      "To avoid counting twice, we keep the higher of that account and the platforms' sum instead of adding them.",
    "stats.days": (n) => `full day${s(n)}`,
    "stats.games": (n) => `game${s(n)} played`,
    "stats.over100": "games over 100 h",
    "stats.films": "2-hour movies",
    "podium.share": (p) => `${p} of your time`,
    "bar.games": (n) => `${n} game${s(n)}`,
    "bar.dedup": (raw, dup) => ` — ${raw} h on the account, ${dup} h of them already counted by your other platforms`,
    "platform.note": (names) =>
      `* ${names}: only the hours your other platforms haven't already counted are added, ` +
      "so the platforms add up to the grand total. Hover the row for details.",
    "genres.note": (share, n) => `Based on ${share}% of your hours (your ${n} most played games). A game with several genres splits its hours between them.`,
    "status.ok": (label, name, n, note) => `✓ ${label} “${name}”: ${n} game${s(n)} played${note ? ` (${note})` : ""}`,
    "status.err": (label, name, msg) => `✕ ${label} “${name}”: ${msg}`,
    "status.pending": (label, name) => `${label} “${name}”…`,
    "account.selected": (name) => `✓ Account selected: ${name}`,
    "account.profile": "view profile",
    "picker.searching": (q) => `Looking up accounts “${q}”…`,
    "picker.blocked": (l) => `${l} is temporarily blocking username search.`,
    "picker.vanity": (q) => `This account matches “${q}” as a profile URL name. Is it yours?`,
    "picker.vanityFriend": (q) => `This account matches “${q}” as a profile URL name. Is it theirs?`,
    "picker.retry": (q) => `Try anyway with “${q}”`,
    "picker.none": (l, q) => `No ${l} account found for “${q}”. Check the spelling.`,
    "picker.which": "Which one is your account?",
    "picker.whichFriend": "Which one is their account?",
    "picker.friendsFirst": " (your Steam friends first)",
    "picker.total": (n) => `${n} accounts have this name.`,
    "cand.created": (y) => `joined ${y}`,
    "cand.games": (n) => `${n} games`,
    "cand.private": "🔒 private",
    "cand.choose": "Choose this account",
    "cand.isPrivate": "This account is private: its hours can't be read",
    "cand.steamFriend": "your Steam friend",
    "compare.title": "Compare with a friend",
    "compare.lead": "Add their usernames: totals head to head, games in common, who leads on each.",
    "compare.open": "Compare with a friend",
    "compare.submit": "Compare",
    "compare.hours": "hours",
    "compare.tie": "Perfect tie!",
    "compare.more": (name, h) => `${name} played ${h} h more.`,
    "compare.played": "games played",
    "compare.over100": "games over 100 h",
    "compare.favHours": "hours on favorite game",
    "compare.fav": "favorite game",
    "compare.byPlatform": "By platform",
    "compare.dedupTip": (counted, raw) => `${counted} h counted out of ${raw} h: the rest is already counted by their other platforms`,
    "compare.dedupNote":
      "* Fortnite / Overwatch: only the hours the player's other platforms haven't already counted are added. Hover the number for details.",
    "compare.common": (n, me, a, them, b) => `${n} game${s(n)} in common · ${me} leads on ${a}, ${them} on ${b}`,
    "compare.noCommon": "No games in common… yet.",
    "compare.moreCommon": (n) => `+ ${n} more games in common.`,
    "theme.toLight": "Switch to light theme",
    "theme.toDark": "Switch to dark theme",
    "lang.switch": "Version française",
    "relay.missing": 'The relay isn\'t configured yet (<code>site/config.js</code>). <a href="?demo">See the demo with sample data</a>.',
    "error.http": (n) => `Error ${n}`,
    "footer": "Only public platform data is used. Hours are cached for 1 hour.",
    "recap.dialog": "Your recap image",
    "recap.creating": "Creating the image…",
    "recap.download": "Download the image",
    "recap.shareImg": "Share the image",
    "recap.close": "Close",
    "recap.kicker": "MY GAMING HOURS",
    "recap.hours": "hours",
    "recap.sub": (d, g, p) => `≈ ${d} day${s(d)} · ${g} game${s(g)} · ${p} platform${s(p)}`,
    "recap.top": "MY MOST PLAYED GAMES",
    "recap.genres": "Favorite genres: ",
    "recap.cta": "Count yours: ",
    "recap.file": "my-gaming-hours.png",
    "recap.shareText": (h) => `${h} hours of gaming in total 🎮`,
  },
};

// Textes propres à chaque plateforme (aide, exemples, mentions)
const PLATFORM_TEXT = {
  fr: {
    steam: {
      placeholder: "Pseudo, code ami ou URL de profil Steam",
      help: "Le plus sûr : ton code ami (Steam → Amis → Ajouter un ami). Le profil et les « Détails des jeux » doivent être publics.",
      privateLabel: "🔒 jeux privés",
      notListedHint: "Pas dans la liste ? Tape ton code ami Steam, affiché dans Steam → Amis → Ajouter un ami : il désigne le compte exact.",
    },
    overwatch: {
      placeholder: "Ton pseudo ou BattleTag (Nom#1234)",
      help: "Le profil de carrière doit être public (dans le jeu : Options → Social). Majuscules comprises.",
      privateLabel: "🔒 profil privé",
      notListedHint: "Pas dans la liste ? Tape ton BattleTag complet (Nom#1234), visible en haut de l'application Battle.net.",
    },
    psn: {
      placeholder: "Ton ID en ligne PSN",
      help: "Jeux PS4 et PS5 uniquement. « Jeux auxquels tu as joué » doit être visible par Tout le monde (Paramètres → Confidentialité).",
      privateLabel: "🔒 jeux privés",
      notListedHint: "Pas dans la liste ? Tape ton ID en ligne exact, tel qu'il s'affiche sur ta console.",
    },
    xbox: {
      placeholder: "Ton gamertag Xbox",
      help: "Jeux Xbox et PC (Game Pass, Microsoft Store). L'historique de jeux doit être visible par Tout le monde (xbox.com → Confidentialité).",
      privateLabel: "🔒 historique privé",
      notListedHint: "Pas dans la liste ? Tape ton gamertag exact, avec le #1234 s'il en a un.",
    },
    fortnite: {
      placeholder: "Ton pseudo Epic Games",
      help: "Battle Royale uniquement, temps passé en partie, depuis fin 2019 : Créatif, LEGO, Festival, Rocket Racing et Sauver le monde ne sont pas publiés par Epic. Pour un total complet, ajoute aussi ton compte PlayStation ou Xbox. Statistiques publiques requises.",
      privateLabel: "🔒 stats privées",
      note: "Battle Royale uniquement",
    },
    riot: { placeholder: "Riot ID (Nom#TAG)" },
  },
  en: {
    steam: {
      placeholder: "Username, friend code or Steam profile URL",
      help: "Most reliable: your friend code (Steam → Friends → Add a Friend). Profile and “Game details” must be public.",
      privateLabel: "🔒 private games",
      notListedHint: "Not in the list? Type the Steam friend code shown in Steam → Friends → Add a Friend: it points to the exact account.",
    },
    overwatch: {
      placeholder: "Your username or BattleTag (Name#1234)",
      help: "Career profile must be public (in game: Options → Social). Case-sensitive.",
      privateLabel: "🔒 private profile",
      notListedHint: "Not in the list? Type the full BattleTag (Name#1234), shown at the top of the Battle.net app.",
    },
    psn: {
      placeholder: "Your PSN online ID",
      help: "PS4 and PS5 games only. “Games you play” must be visible to Anyone (Settings → Privacy).",
      privateLabel: "🔒 private games",
      notListedHint: "Not in the list? Type the exact online ID, as shown on the console.",
    },
    xbox: {
      placeholder: "Your Xbox gamertag",
      help: "Xbox and PC games (Game Pass, Microsoft Store). Game history must be visible to Everyone (xbox.com → Privacy).",
      privateLabel: "🔒 private history",
      notListedHint: "Not in the list? Type the exact gamertag, with its #1234 suffix if it has one.",
    },
    fortnite: {
      placeholder: "Your Epic Games username",
      help: "Battle Royale only, time spent in matches, since late 2019: Creative, LEGO, Festival, Rocket Racing and Save the World aren't published by Epic. For a full total, also add your PlayStation or Xbox account. Public stats required.",
      privateLabel: "🔒 private stats",
      note: "Battle Royale only",
    },
    riot: { placeholder: "Riot ID (Name#TAG)" },
  },
};

export function t(key, ...args) {
  const v = DICT[LANG][key] ?? DICT.fr[key] ?? key;
  return typeof v === "function" ? v(...args) : v;
}

export const pt = (platformId, field) => PLATFORM_TEXT[LANG][platformId]?.[field] ?? PLATFORM_TEXT.fr[platformId]?.[field];

// Genres : la base et la boutique Steam les donnent en français.
const GENRES_EN = {
  Tir: "Shooter", "Battle royale": "Battle royale", Action: "Action", Aventure: "Adventure", RPG: "RPG", MMO: "MMO", MOBA: "MOBA",
  Stratégie: "Strategy", Gestion: "Management", Simulation: "Simulation", Sport: "Sports", Course: "Racing", Combat: "Fighting",
  Plateforme: "Platformer", Réflexion: "Puzzle", Horreur: "Horror", Survie: "Survival", "Bac à sable": "Sandbox",
  "Party game": "Party game", Rythme: "Rhythm", Roguelike: "Roguelike", Cartes: "Cards", Indépendant: "Indie",
  Occasionnel: "Casual", Famille: "Family", "Jeux de société": "Board games", Éducatif: "Educational",
};
export const genre = (g) => (LANG === "en" ? GENRES_EN[g] || g : g);

// Erreurs du relais (rédigées en français) : version anglaise selon le code et la plateforme.
const RELAY_ERRORS_EN = {
  private: {
    steam: "This account's games aren't visible. If it's yours, make your profile and “Game details” public in Steam's privacy settings; otherwise use your Steam friend code.",
    psn: "This account's games are private. On the console: Settings → Users and Accounts → Privacy → “Games you play” → Anyone.",
    xbox: "This account's game history is private. On xbox.com: Privacy → game and app history → Everyone.",
    overwatch: "This Overwatch profile is private. In game: Options → Social → Career Profile Visibility → Public.",
    fortnite: "These Fortnite stats are private. In game: Settings → Account and Privacy → show your stats publicly.",
    default: "This account is private.",
  },
  not_found: {
    steam: "Steam profile not found. Use your friend code (Steam → Friends → Add a Friend) or your profile URL.",
    psn: "PSN online ID not found. Check the spelling (it's the name shown on your console).",
    xbox: "Xbox gamertag not found. Check the spelling (with the #1234 if it has one).",
    overwatch: "Overwatch profile not found. Check the BattleTag (Name#1234, case-sensitive) and that the career profile is public.",
    fortnite: "Epic username not found. Use your Epic Games display name (top right in Fortnite).",
    default: "Account not found.",
  },
  rate_limited: { default: "Too many requests right now, try again in a few minutes." },
  config: { default: "This platform is temporarily unavailable on this site, try again later." },
  upstream: { default: "The platform's servers aren't responding, try again later." },
  no_playtime: { default: "The platform returned no playtime for this account, try again later." },
  bad_user: { default: "Invalid username." },
  bad_request: { default: "Invalid request." },
  internal: { default: "Unexpected error while contacting the platform." },
};

export function relayError(platform, code, message) {
  if (LANG === "fr" || !code) return message;
  const entry = RELAY_ERRORS_EN[code];
  return entry ? entry[platform] || entry.default : message;
}

// Textes fixes de la page : data-i18n="clé" (texte), data-i18n-placeholder / -aria-label / -title
export function applyStatic(root = document) {
  document.documentElement.lang = LANG;
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const attr of ["placeholder", "aria-label", "title"]) {
    for (const el of root.querySelectorAll(`[data-i18n-${attr}]`)) el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`)));
  }
}

export function switchLanguage() {
  const next = LANG === "fr" ? "en" : "fr";
  try {
    localStorage.setItem("lang", next);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.set("lang", next);
  location.href = url.toString();
}
