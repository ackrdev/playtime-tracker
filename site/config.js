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
  },
  { id: "psn", label: "PlayStation", placeholder: "ID en ligne PSN", available: false },
  { id: "xbox", label: "Xbox", placeholder: "Gamertag", available: false },
  { id: "overwatch", label: "Overwatch", placeholder: "BattleTag (Nom#1234)", available: false },
  { id: "riot", label: "League of Legends", placeholder: "Riot ID (Nom#TAG)", available: false },
];
