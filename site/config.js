// Adresse du relais Cloudflare Worker (affichée par Cloudflare après le premier déploiement).
// Exemple : "https://playtime-tracker-relay.<ton-sous-domaine>.workers.dev"
export const RELAY_URL = "https://playtime-tracker-relay.versepro.workers.dev";

// Wrapped de l'année : bouton et bandeau visibles jusqu'à la date indiquée (inclus).
export const WRAPPED = { year: 2026, until: "2027-01-31" };

// Monétisation : laissés vides, le bouton de dons et la carte « Ton prochain jeu » restent cachés.
export const DONATE_URL = "https://ko-fi.com/ackrdev";
export const AFFILIATE = { instantGaming: "gamer-67ff6e" }; // identifiant d'affilié Instant Gaming (paramètre igr)

// Plateformes proposées dans le formulaire. `available: false` = affichée mais pas encore branchée.
export const PLATFORMS = [
  {
    id: "steam",
    label: "Steam",
    placeholder: "Pseudo, code ami ou URL de profil Steam",
    help: "Le plus sûr : ton code ami (Steam → Amis → Ajouter un ami). Le profil et les « Détails des jeux » doivent être publics.",
    available: true,
    // Pseudo affiché ambigu → le relais propose les comptes correspondants (/api/steam/search)
    searchable: true,
    isDirect: (v) => /^\d{17}$/.test(v) || /^\d{5,10}$/.test(v) || /steamcommunity\.com\/(id|profiles)\//i.test(v),
    privateLabel: "🔒 jeux privés",
    notListedHint: "Pas dans la liste ? Tape ton code ami Steam, affiché dans Steam → Amis → Ajouter un ami : il désigne le compte exact.",
  },
  {
    id: "overwatch",
    label: "Overwatch",
    placeholder: "Ton pseudo ou BattleTag (Nom#1234)",
    help: "Le profil de carrière doit être public (dans le jeu : Options → Social). Majuscules comprises.",
    available: true,
    searchable: true,
    // BattleTag complet ou identifiant Blizzard issu de la recherche → pas besoin de choisir
    isDirect: (v) => /#\d+$/.test(v) || /^[0-9a-f]{16,}\|[0-9a-f]{16,}$/i.test(v),
    privateLabel: "🔒 profil privé",
    // Le profil Blizzard compte toutes les heures du jeu, y compris celles jouées via Steam :
    // en cas de doublon avec un launcher, on garde le maximum au lieu d'additionner.
    tracksWholeGame: true,
    notListedHint: "Pas dans la liste ? Tape ton BattleTag complet (Nom#1234), visible en haut de l'application Battle.net.",
  },
  {
    id: "psn",
    label: "PlayStation",
    placeholder: "Ton ID en ligne PSN",
    help: "Jeux PS4 et PS5 uniquement. « Jeux auxquels tu as joué » doit être visible par Tout le monde (Paramètres → Confidentialité).",
    available: true,
    searchable: true,
    // Identifiant de compte numérique issu de la recherche → pas besoin de choisir
    isDirect: (v) => /^\d{6,20}$/.test(v),
    privateLabel: "🔒 jeux privés",
    notListedHint: "Pas dans la liste ? Tape ton ID en ligne exact, tel qu'il s'affiche sur ta console.",
  },
  {
    id: "xbox",
    label: "Xbox",
    placeholder: "Ton gamertag Xbox",
    help: "Jeux Xbox et PC (Game Pass, Microsoft Store). L'historique de jeux doit être visible par Tout le monde (xbox.com → Confidentialité).",
    available: true,
    searchable: true,
    // XUID numérique issu de la recherche → pas besoin de choisir
    isDirect: (v) => /^\d{15,17}$/.test(v),
    privateLabel: "🔒 historique privé",
    notListedHint: "Pas dans la liste ? Tape ton gamertag exact, avec le #1234 s'il en a un.",
  },
  {
    id: "fortnite",
    label: "Fortnite",
    placeholder: "Ton pseudo Epic Games",
    help: "Battle Royale uniquement, temps passé en partie, depuis fin 2019 : Créatif, LEGO, Festival, Rocket Racing et Sauver le monde ne sont pas publiés par Epic. Pour un total complet, ajoute aussi ton compte PlayStation ou Xbox. Statistiques publiques requises.",
    available: true,
    searchable: false,
    privateLabel: "🔒 stats privées",
    // Compte Epic = toutes les plateformes : en cas de doublon avec PlayStation ou Xbox, on garde le maximum.
    tracksWholeGame: true,
    note: "Battle Royale uniquement",
  },
  { id: "riot", label: "League of Legends", placeholder: "Riot ID (Nom#TAG)", available: false },
];
