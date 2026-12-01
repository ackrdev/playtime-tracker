// Adresse du relais Cloudflare Worker (affichée par Cloudflare après le premier déploiement).
// Exemple : "https://playtime-tracker-relay.<ton-sous-domaine>.workers.dev"
export const RELAY_URL = "https://playtime-tracker-relay.versepro.workers.dev";

// Plateformes proposées dans le formulaire. `available: false` = affichée mais pas encore branchée.
export const PLATFORMS = [
  {
    id: "steam",
    label: "Steam",
    placeholder: "Ton pseudo Steam (ou l'URL de ton profil)",
    help: "Le profil et les « Détails des jeux » doivent être publics.",
    available: true,
    // Pseudo affiché ambigu → le relais propose les comptes correspondants (/api/steam/search)
    searchable: true,
    isDirect: (v) => /^\d{17}$/.test(v) || /steamcommunity\.com\/(id|profiles)\//i.test(v),
    privateLabel: "🔒 jeux privés",
    notListedHint: "Pas dans la liste ? Colle l'URL de ton profil Steam (clic droit sur ton profil → Copier l'adresse de la page).",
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
  { id: "psn", label: "PlayStation", placeholder: "ID en ligne PSN", available: false },
  { id: "xbox", label: "Xbox", placeholder: "Gamertag", available: false },
  { id: "riot", label: "League of Legends", placeholder: "Riot ID (Nom#TAG)", available: false },
];
