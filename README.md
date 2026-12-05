# IPPOO ASSURANCE

Plateforme de micro-assurance pour les travailleurs du secteur informel :
santé, biens et moyens de subsistance, avec un espace client installable (PWA).

## Stack

- React 18, Vite 6, Tailwind CSS v4, React Router 7, Motion, lucide-react
- Supabase : Edge Function (`supabase/functions/server`) et migrations Postgres (`supabase/migrations`)
- Firebase Cloud Messaging pour les notifications push
- Déploiement : Cloudflare Workers (assets statiques, voir `wrangler.jsonc`)

## Démarrage

Prérequis : Node 22 et pnpm 10 (versions exactes dans `.mise.toml`).

```sh
pnpm install
pnpm dev      # serveur de développement
pnpm build    # build de production dans dist/
pnpm preview  # prévisualisation du build
```

Le build passe par `vite.figma.config.ts`, qui lit `.figma/make/` (titre,
langue et métadonnées de `index.html`). Ne supprimez pas ce dossier.

## Structure

| Dossier | Contenu |
|---|---|
| `src/app` | Pages, composants, espace client et données |
| `src/imports` | Images et logos |
| `src/styles` | Thème, polices et styles globaux |
| `public` | Icônes PWA et service worker FCM |
| `supabase` | Edge Function et migrations SQL |
| `scripts` | Publication sur GitHub |

## Secrets

Le front n'utilise que la clé publique `anon` de Supabase (`utils/supabase/info.tsx`).
Les secrets serveur sont définis dans Supabase (`supabase secrets set …`), jamais dans le dépôt :
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_API_KEY`, `FIREBASE_APP_ID`,
`FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_PROJECT_ID`, `PUBLIC_APP_URL`.

Les fichiers `.env*`, les clés privées et les fichiers de jetons sont ignorés par `.gitignore`.

## Publication sur GitHub

```sh
GITHUB_TOKEN=<jeton> sh scripts/push-github.sh "Message du commit"
```

Le script publie un instantané propre du projet sur `IPPOO-TEAM/ippoo-insurance` :
les images sont envoyées comme fichiers classiques (sans Git LFS) et le commit
s'ajoute à l'historique GitHub, sans jamais forcer l'envoi.
