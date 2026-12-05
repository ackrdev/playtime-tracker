# HoursPlayed — notes de projet (lues automatiquement par Claude Code)

Site public qui additionne les heures de jeu d'un visiteur à partir de ses seuls pseudos.
Langue de travail avec le propriétaire (ackrdev) : **français**, réponses directes et concises.

## Règles produit (fixées par le propriétaire)
- Le visiteur ne donne **que des pseudos** : pas de compte, pas de mot de passe, pas d'import, pas de jeton.
- **Ne jamais contourner** une protection anti-robots, un quota ou un réglage de confidentialité (pas de rotation d'IP, pas de scraping de sites qui bloquent).
- Ne jamais afficher de chiffre inventé ni « heures jouées en 2026 » (aucune plateforme ne publie d'heures par année).
- Dépôt **public** : jamais de secret, d'e-mail perso ou de nom réel dans le code ou les commits.

## Adresses
- Site : https://hoursplayed.app (ancienne adresse https://ackrdev.github.io/playtime-tracker/ redirigée)
- Relais : https://playtime-tracker-relay.versepro.workers.dev — diagnostic `/api/status` (clés présentes oui/non)
- Contact public : contact@hoursplayed.app (Cloudflare Email Routing → boîte perso du propriétaire)

## Architecture
- `site/` : HTML/CSS/JS sans framework ni build, GitHub Pages, domaine personnalisé (DNS chez Cloudflare, nuage **gris** obligatoire).
  - `app.js` (logique), `config.js` (plateformes, `RELAY_URL`, `WRAPPED`, `DONATE_URL`, `AFFILIATE`), `i18n.js` (FR/EN, `t()`, `pt()`, traduction des erreurs du relais), `icons.js` (Simple Icons CC0 + pictos maison), `recap.js` (images canvas : récap 1080×1350 et Wrapped 1080×1920), `legal.html`, `og.png`.
  - `?demo` = données fictives sans relais ; `?lang=en|fr` ; comptes dans l'adresse : `#steam=…&psn=…&vs-xbox=…` (`vs-` = ami à comparer).
- `worker/` : relais Cloudflare Worker. Une source = `worker/src/sources/<nom>.js` exposant `fetchPlaytime(user, env)` et éventuellement `search(q, env)`, `friends(user, env)`. Routes `/api/<source>?user=`, `/api/<source>/search?q=`, `/api/steam/friends?user=`, `/api/genres?g=…` (≤ 10 jeux), `/api/suggest?genre=…&played=…`, `/api/status`.
  - Cache 1 h par pseudo (`CACHE_VERSION` dans `index.js` : l'augmenter quand le format des réponses change). Pas de cache pour les recherches vides ni les réponses `unavailable`.
  - Format renvoyé : `{ platform, account:{id,name,avatar,url}, games:[{id,name,minutes,icon,cover,lastPlayed}] }`.
- Déploiement automatique sur push vers `main` : `.github/workflows/pages.yml` (site, remplace `__VERSION__` par le SHA, pause de 15 s avant `deploy-pages` contre une erreur intermittente d'artefact) et `worker.yml` (tests puis wrangler).
- Tests : `node --test "worker/test/**/*.test.js"` (48 tests, tous verts).

## Sources de données
| Plateforme | Source | Secret Cloudflare | Notes |
|---|---|---|---|
| Steam | API Web officielle + recherche communautaire (non officielle) | `STEAM_API_KEY` | Recherche par pseudo **bloquée par Steam (429)** depuis Cloudflare : repli sur nom d'URL proposé (jamais choisi d'office), **code ami** (calcul, sans requête), URL de profil, et **amis Steam** du visiteur pour la comparaison |
| PlayStation | API non officielle de l'appli mobile | `PSN_NPSSO` (compte secondaire) | Jeux PS4/PS5 seulement ; jeton à renouveler ~tous les 2 mois (rappel programmé le 19/01/2027) |
| Xbox | OpenXBL (xbl.io) | `OPENXBL_API_KEY` | Réponses enveloppées dans `content` ; quota gratuit 150 req/h signalé par une réponse **200** décrivant la limite → traitée en 429 |
| Overwatch | OverFast API | aucun | `tracksWholeGame` |
| Fortnite | fortnite-api.com | `FORTNITE_API_KEY` | Battle Royale uniquement ; `tracksWholeGame` |
| Genres | base intégrée `worker/src/data/genres-db.js` (~300 jeux/séries, 22 genres, préfixes), puis boutique Steam | `RAWG_API_KEY` optionnel | |

Pas de source possible : launcher Epic, EA, launcher Battle.net, Switch (temps non public). League of Legends non fait (clé Riot, estimation seulement).

**Doublons** : un compte « jeu entier » (Fortnite, Overwatch) n'est pas additionné aux plateformes pour le même jeu : on garde le maximum ; dans les cartes par plateforme/compte il ne compte que le surplus → la somme des plateformes = grand total.

## Monétisation (active)
- Dons : https://ko-fi.com/ackrdev (`DONATE_URL`) — carte orange après le podium, pied de page, fenêtre du récap.
- Affiliation Instant Gaming, identifiant `gamer-67ff6e` (`AFFILIATE.instantGaming`) — carte « Ton prochain jeu » (genre préféré, jeux non joués, hors gratuits/Nintendo), liens `rel="sponsored"` + mention.
- Statistiques : Cloudflare Web Analytics (sans cookies) — consultées par le propriétaire dans son tableau de bord Cloudflare (Claude n'y a pas accès).
- Mentions légales : éditeur « ackrdev », non professionnel (LCEN art. 6-III-2). À revoir si les revenus deviennent réguliers (micro-entreprise).

## Design
- Thème **Arcade** (inspiré de Nutlope/hallmark) : fond aubergine + texture CRT statique, Bungee (titre, capitales, décalage RGB), Chivo (texte, titres de section en casse normale), Silkscreen (grands chiffres ≥ 40 px seulement), ember `oklch(66% .215 40)` pour l'action, acid `oklch(88% .195 115)` pour chiffres et ombres dures, boutons à ombre dure, rayon 4 px, pas de cartes imbriquées, pas d'émoji-icône, pas de séparateur « · » visible.
- Variante claire « borne en plein jour ». Couleurs des plateformes inchangées (palette validée daltonisme, ordre fixe).
- Avant publication : axe-core sans erreur (FR/EN, clair/sombre), pas de débordement mobile (attention : `overflow-x: clip` masque les débordements, mesurer la largeur de `#results`), captures Playwright.
- Les images récap et Wrapped ont encore l'ancien style bleu (pas encore passées en Arcade).

## Git
- Commits au nom **ackrdev**, adresse `273115516+ackrdev@users.noreply.github.com` (jamais l'adresse perso), messages en français, trailers Co-Authored-By/Claude-Session.
- Pousser sur `main-fbbn0o` **et** `main` (`git push origin HEAD:main-fbbn0o HEAD:main`) ; `main` déclenche les déploiements.

## Environnement cloud
- Environnement « playtime-tracker » : réseau limité au relais, à ackrdev.github.io et hoursplayed.app (+ registres de paquets). Les autres hôtes (images Steam/PSN/Xbox, sites tiers) se demandent ponctuellement puis se retirent.
- Le conteneur est éphémère : tout ce qui doit durer doit être commité et poussé.

## Pistes en attente
- Cartes cadeaux PSN/Xbox/Steam en affiliation selon la plateforme du visiteur.
- Thèmes de récap réservés aux donateurs (code Ko-fi), autres boutiques affiliées, pages SEO, widget OBS.
- Passer les images récap/Wrapped au style Arcade.
- Wrapped : bandeau et bouton visibles jusqu'au 31/01/2027 (`WRAPPED` dans `config.js`), changer l'année l'an prochain.
