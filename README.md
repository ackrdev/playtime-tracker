# Playtime Tracker

Tape tes pseudos de jeu, le site additionne tes heures sur toutes tes plateformes et les affiche par plateforme, compte et jeu.

- **Site** : https://hoursplayed.app ([démo avec données fictives](https://hoursplayed.app/?demo)) — ancienne adresse https://ackrdev.github.io/playtime-tracker/ redirigée
- Les pseudos sont stockés uniquement dans l'URL (`#steam=pseudo&steam=autre`) : le lien est partageable, rien n'est enregistré côté serveur.

## Architecture

```
site/      Page statique (HTML/JS, sans build) → GitHub Pages
worker/    Relais Cloudflare Worker : interroge les plateformes avec les clés du site
           (cachées) et renvoie un JSON normalisé. Résultats en cache 1 h.
  src/sources/<plateforme>.js   une source = un fichier
```

Le relais est nécessaire car les plateformes bloquent les appels directs depuis un navigateur (CORS) et les clés d'API ne doivent pas être visibles.

Format renvoyé par `GET /api/<source>?user=<pseudo>` :

```json
{ "platform": "steam",
  "account": { "id": "…", "name": "…", "avatar": "…", "url": "…" },
  "games": [{ "id": "…", "name": "Portal 2", "minutes": 1234, "icon": "…" }] }
```

`GET /api/<source>/search?q=<pseudo affiché>` (Steam) renvoie les comptes correspondants (avatar, pays, année de création, jeux publics ou non) pour que l'utilisateur choisisse le sien. Elle s'appuie sur la recherche de la communauté Steam, non officielle : si elle tombe en panne, le site utilise le pseudo tel quel et l'URL de profil reste acceptée.

## Plateformes

| Plateforme | État |
|---|---|
| Steam | ✅ API officielle |
| Overwatch | ✅ [OverFast API](https://overfast-api.tekrop.fr) (non officielle, sans clé) : temps de jeu total, profil de carrière public requis. Comme le profil Blizzard inclut les heures jouées via Steam, le site garde le maximum des deux au lieu de les additionner. |
| PlayStation, Xbox, League of Legends | 🔜 prévues |
| EA, Epic, Battle.net (launcher), Switch | ❌ temps de jeu non public |

## Mise en route

1. **Clé Steam** : https://steamcommunity.com/dev/apikey
2. **Cloudflare** : créer un jeton d'API (modèle « Edit Cloudflare Workers »), puis l'ajouter avec l'identifiant de compte dans les secrets du dépôt GitHub : `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Chaque push sur `worker/` redéploie le relais.
3. **Clé Steam sur le relais** : Cloudflare → Workers → `playtime-tracker-relay` → Settings → Variables and Secrets → ajouter le secret `STEAM_API_KEY`.
4. Copier l'adresse `…workers.dev` du relais dans `site/config.js` (`RELAY_URL`) et pousser.

## Développement

```bash
cd worker && node --test "test/**/*.test.js"      # tests du relais (faux Steam, sans réseau)
npx wrangler dev                    # relais en local (clé dans worker/.dev.vars : STEAM_API_KEY=…)
npx http-server site -p 8080        # site en local → http://localhost:8080/?demo
```
