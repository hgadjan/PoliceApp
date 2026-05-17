# Police App

Application desktop de gestion des agents de police nationale.

## Stack

- **Tauri 2** (Rust) — desktop shell, bundling natif
- **Next.js 15** (TypeScript, App Router, static export) — UI
- **Mantine 9** — composants UI
- **Rust + axum** — serveur HTTP local
- **SQLite + sqlx** — base de données embarquée
- **TanStack Query** — cache des requêtes API

## Architecture

```
┌─ Tauri binary (.dmg / .msi) ─────────────────┐
│  WebView : Next.js static UI (Mantine)       │
│       │                                       │
│       ▼  fetch http://127.0.0.1:8765/api/... │
│  axum HTTP server                             │
│       │                                       │
│       ▼                                       │
│  SQLite db.sqlite                             │
└──────────────────────────────────────────────┘
```

Stockage local : `~/Library/Application Support/ne.gov.PoliceApp.PoliceApp/` (macOS)

## Développement

```bash
# Pré-requis : Rust, Node 18+, pnpm
pnpm install

# Mode dev (hot reload UI + API)
pnpm tauri dev

# API HTTP : http://127.0.0.1:8765/api/health
```

## Build distributable

```bash
pnpm tauri build
```

Artefacts produits dans `src-tauri/target/release/bundle/` :
- **macOS** : `dmg/PoliceApp_0.1.0_aarch64.dmg`
- **Windows** : `msi/PoliceApp_0.1.0_x64_en-US.msi` (build sur Windows uniquement)

## Tests backend

```bash
cd src-tauri
cargo test -- --test-threads=1
```

14 tests d'intégration HTTP couvrant agents, grades, corps, stats.

## Fonctionnalités MVP (v0.1.0)

- CRUD agents (12 champs : matricule, nom, prénom, naissance, sexe, groupe sanguin, grade, service, etc.)
- CRUD grades + corps avec FK RESTRICT
- Upload photo par agent
- Recherche + filtres (statut, grade)
- Multi-sélection + suppression en lot
- Dashboard (KPIs + graphique répartition par grade)
- Command palette Cmd+K
- Raccourcis clavier (N, Cmd+N, G+D, G+A, Echap)
- Page paramètres
- Bundle .dmg standalone (5.2 MB)

## Hors-scope (versions futures)

- Génération de cartes professionnelles PDF
- API exposée sur LAN + token d'authentification
- App mobile compagnon (consomme l'API)
- Multi-utilisateur / login
- Auto-update
- Migration assistée vers PostgreSQL

## Stockage des données

| Fichier | Emplacement | Description |
|---|---|---|
| Base SQLite | `<app_data>/db.sqlite` | Tables agents, grades, corps |
| Photos | `<app_data>/photos/{matricule}.{ext}` | Photos individuelles des agents |
| Logs Tauri | (cf. tauri docs selon OS) | Tracing axum |

Backup : il suffit de copier le dossier `<app_data>/` complet.
