// Adresse du relais Cloudflare Worker (affichée par Cloudflare après le premier déploiement).
// Exemple : "https://playtime-tracker-relay.<ton-sous-domaine>.workers.dev"
export const RELAY_URL = "https://playtime-tracker-relay.versepro.workers.dev";

// Plateformes proposées dans le formulaire. `available: false` = affichée mais pas encore branchée.
export const PLATFORMS = [
  {
    id: "steam",
    label: "Steam",
    placeholder: "Nom d'URL du profil, URL complète ou SteamID64",
    help: "Le profil et les « Détails des jeux » doivent être publics.",
    available: true,
  },
  { id: "psn", label: "PlayStation", placeholder: "ID en ligne PSN", available: false },
  { id: "xbox", label: "Xbox", placeholder: "Gamertag", available: false },
  { id: "overwatch", label: "Overwatch", placeholder: "BattleTag (Nom#1234)", available: false },
  { id: "riot", label: "League of Legends", placeholder: "Riot ID (Nom#TAG)", available: false },
];
