# Tirage au sort en direct — Concours des 20 ans de Dialarme

Application interne qui réalise, **en direct**, les deux tirages au sort mensuels des concours des 20 ans :
1. **Parrainage** (clients existants)
2. **Grand Jeu des 20 ans** (acquisition / nouveaux prospects)

L'écran de l'app est partagé dans **StreamYard** (studio portrait 9:16) pour la diffusion sur Instagram / Facebook, pendant que la personne anime en direct.

## Fonctionnement
- `app/page.js` : interface de tirage (défilement animé ≥ 5 s, écran d'annonce du gagnant par **prénom**, enchaînement des 2 tirages).
- `app/api/participants` : lit les participants du mois **côté serveur** (le token Airtable n'est jamais exposé au navigateur).
  - Acquisition → table **Participations** (`OTP vérifié` coché + `Mois` du tirage).
  - Parrainage → table **Parrainage** (`Mois` du tirage).
  - Affichage RGPD-safe : *Prénom + initiale + localité*.
- `app/api/winner` : enregistre le gagnant (`Statut tirage` = `Gagnant`) dans sa table.
- `middleware.js` : protège l'accès par mot de passe (HTTP Basic Auth).

## Variables d'environnement
À définir dans Vercel (Project → Settings → Environment Variables), voir `.env.example` :

| Variable | Rôle |
|---|---|
| `AIRTABLE_TOKEN` | Personal Access Token Airtable (scopes `data.records:read` + `data.records:write` sur la base). |
| `AIRTABLE_BASE_ID` | `appRDbPMo6R7tDjHU` (base « Concours 20 ans »). |
| `ACCESS_PASSWORD` | Mot de passe d'accès à l'app. Vide = pas de protection. |

## Déploiement (Vercel)
1. Importer ce repo dans Vercel (framework détecté : Next.js).
2. Renseigner les 3 variables d'environnement ci-dessus.
3. Déployer. (Option : brancher un domaine type `tirage.dialarme.ch`.)

## Lancer le live
1. Ouvrir l'URL de l'app, saisir le mot de passe.
2. Renseigner le **mois du tirage** (par défaut : mois courant, format `MM/YYYY`), puis lancer.
3. Partager cet onglet dans StreamYard (portrait), passer en direct, cliquer les tirages.

## Développement local
```bash
npm install
cp .env.example .env     # puis renseigner les valeurs
npm run dev
```

## À venir / pistes
- Lier le gagnant à la ligne du mois dans la table **Tirages** (champs `Gagnant` / `Parrainage`).
- Marquer les non-gagnants « à traiter » + canal (funnel leads positionnés).
- Tirage côté serveur (plutôt que client) si l'on veut une sélection non manipulable.
