# Système de templates HTML pour génération de cartes — Design

**Date** : 2026-05-18
**Statut** : Design en attente de validation
**Projet** : `/Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/`

## 1. Contexte et objectif

Le MVP de PoliceApp permet le CRUD des agents. La fonctionnalité métier centrale — **générer la carte d'identité professionnelle** — est marquée hors-scope MVP.

Cette spec ajoute cette fonctionnalité via un **système de templates HTML** plutôt qu'un layout hardcodé. Motivations :
- Non-développeurs peuvent créer/modifier des templates dans n'importe quel éditeur HTML
- Templates portables : import/export en HTML (raw) ou JSON (avec assets embarqués)
- Évolutif : prépare le terrain pour un éditeur visuel futur
- Adaptable : différents corps (Police, Garde Nationale) peuvent avoir leurs templates distincts

## 2. Principe

Un **template** est un fichier HTML autonome avec :
- Du HTML/CSS pour la mise en forme
- Des placeholders de variables (ex: `{{matricule}}`) substituées au moment de la génération
- Des références à des assets (images de fond, logos) servis par le backend

Au moment de la génération de carte :
1. Backend assigne un `num_carte` à l'agent (si pas déjà)
2. Frontend charge le template HTML + les données de l'agent
3. Substitution des variables
4. Rendu dans un iframe caché
5. Capture via `html2canvas` → assemblage PDF via `jsPDF`
6. Téléchargement du PDF par le navigateur

## 3. Format du template

### 3.1 HTML (format primaire)

Un template = un seul fichier HTML autonome. Structure attendue :

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { size: 85mm 130mm; margin: 0; }
    body { margin: 0; font-family: 'Times New Roman', serif; }
    .page { width: 85mm; height: 130mm; position: relative; page-break-after: always; overflow: hidden; }
    .page:last-child { page-break-after: auto; }
    /* styles libres */
  </style>
</head>
<body>
  <section class="page page-recto" style="background-image: url('assets/recto-bg.jpg')">
    <!-- contenu superposé avec variables -->
    <div class="grade-box">{{grade_libelle_upper}}</div>
    <img class="photo" src="{{photo_url}}" />
  </section>

  <section class="page page-verso" style="background-image: url('assets/verso-bg.jpg')">
    <h2>N° {{num_carte}}</h2>
    <p>Matricule : {{matricule}}</p>
    <p>Nom : {{nom}}</p>
    <p>Prénom : {{prenom}}</p>
    <p>Date de naissance : {{date_naissance}}</p>
    <p>Lieu de naissance : {{lieu_naissance}}</p>
    <p>Groupe sanguin : {{groupe_sanguin}}</p>
    <p>Numéro de contact : {{telephone}}</p>
    <p>{{lieu_emission}}, le {{date_emission}}</p>
  </section>
</body>
</html>
```

**Convention** :
- Chaque `<section class="page">` représente une page du PDF.
- Les `<section>` sont séparées par un saut de page (`page-break-after: always`).
- Le `class="page-recto"` / `class="page-verso"` est informatif (utile pour styling, pas obligatoire).
- Les chemins d'assets sont **relatifs** : `assets/recto-bg.jpg` → résolu vers `<API_BASE>/api/templates/assets/recto-bg.jpg`.

### 3.2 JSON (format auto-contenu)

Pour partage/distribution, on supporte un format JSON qui embarque les assets en base64 :

```json
{
  "nom": "Carte Police Standard",
  "description": "Carte d'identité professionnelle Police Nationale",
  "version": "1.0",
  "html": "<!DOCTYPE html>... contenu complet ...",
  "assets": [
    { "filename": "recto-bg.jpg", "mime": "image/jpeg", "data_base64": "/9j/4AAQSk..." },
    { "filename": "verso-bg.jpg", "mime": "image/jpeg", "data_base64": "/9j/4AAQSk..." }
  ]
}
```

À l'import JSON : le serveur sauvegarde le HTML dans la table `template` ET décode tous les assets pour les déposer dans `<app_data>/templates/assets/`.

À l'export JSON : le serveur sérialise le HTML + lit chaque asset référencé pour le base64-encoder.

## 4. Syntaxes de variables

Le moteur de substitution supporte **3 syntaxes** pour la souplesse :

| Syntaxe | Exemple | Usage |
|---|---|---|
| **`{{var}}`** ⭐ | `{{matricule}}` | Mustache — recommandé (universel) |
| **`${var}`** | `${matricule}` | Template literal JS |
| **`$var`** | `$matricule` | Shell — supporté pour souplesse, déconseillé (ambigu avec CSS, peut matcher `$1` ailleurs) |

L'ordre de remplacement : `{{...}}` d'abord, puis `${...}`, puis `$nom_de_variable` (uniquement si suivi d'un caractère non-alphanumérique ou fin de chaîne).

## 5. Variables disponibles

| Catégorie | Variable | Source | Format |
|---|---|---|---|
| **Identité** | `matricule` | agent.matricule | tel quel |
| | `nom` | agent.nom | tel quel |
| | `prenom` | agent.prenom | tel quel |
| | `sexe` | agent.sexe | "Masculin" / "Féminin" |
| | `sexe_code` | agent.sexe | "M" / "F" |
| | `date_naissance` | agent.date_naissance | DD/MM/YYYY |
| | `date_naissance_iso` | agent.date_naissance | YYYY-MM-DD |
| | `lieu_naissance` | agent.lieu_naissance | tel quel (vide si null) |
| | `groupe_sanguin` | agent.groupe_sanguin | tel quel (vide si null) |
| | `telephone` | agent.telephone | tel quel (vide si null) |
| | `age` | calc. depuis date_naissance | "40" |
| **Affectation** | `grade_libelle` | grade.libelle | tel quel (ex: "Brigadier") |
| | `grade_libelle_upper` | grade.libelle | UPPERCASE (ex: "BRIGADIER") |
| | `corps_libelle` | corps.libelle | tel quel (vide si pas de corps) |
| | `service` | agent.service | tel quel (vide si null) |
| | `statut` | agent.statut | "Actif" / "Retraité" / "Suspendu" |
| **Carte** | `num_carte` | agent.num_carte | tel quel (ex: "NE-POL-20260023") |
| | `date_emission` | now() | DD/MM/YYYY |
| | `date_emission_iso` | now() | YYYY-MM-DD |
| | `lieu_emission` | param app (défaut "Niamey") | tel quel |
| **Photo** | `photo_url` | calc. | URL absolue vers `/api/photos/{matricule}` (ou data: URI si photo absente : avatar généré) |

Les variables non substituées (typo, variable inconnue) sont laissées telles quelles dans le HTML (visible à l'utilisateur pour debug).

## 6. Modifications backend

### 6.1 Schéma DB

**Nouvelle table `template`** :
```sql
CREATE TABLE template (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nom         TEXT NOT NULL UNIQUE,
    description TEXT,
    html        TEXT NOT NULL,
    par_defaut  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX idx_template_par_defaut ON template(par_defaut) WHERE par_defaut = 1;
```

**Sémantique du "par défaut"** :
- L'index unique partiel garantit au niveau DB qu'au plus un template a `par_defaut = 1` à tout moment.
- L'application maintient l'invariant : lorsqu'on crée/modifie un template avec `par_defaut = true`, le backend exécute d'abord `UPDATE template SET par_defaut = 0 WHERE par_defaut = 1` dans une transaction, puis assigne le nouveau. Pas d'erreur de contrainte donc.
- Conséquence : il peut y avoir 0 ou 1 template par défaut. Le bouton "Générer carte" affiche une notification rouge si 0.

**Nouvelle colonne sur `agent`** :
```sql
ALTER TABLE agent ADD COLUMN num_carte TEXT;
CREATE UNIQUE INDEX idx_agent_num_carte ON agent(num_carte) WHERE num_carte IS NOT NULL;
```

### 6.2 Stockage des assets

Dans `<app_data>/PoliceApp/templates/assets/`. Le dossier est créé au démarrage du serveur si absent.

### 6.3 Endpoints axum

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/templates` | Liste tous les templates (avec `par_defaut`) |
| GET | `/api/templates/:id` | Détail (inclut le HTML) |
| GET | `/api/templates/default` | Template par défaut (ou 404 si aucun) |
| POST | `/api/templates` | Création JSON `{nom, description?, html, par_defaut?}` |
| POST | `/api/templates/import-html` | Multipart : champ `file` (fichier .html) + champ `nom` (string). Le HTML est lu et stocké. |
| POST | `/api/templates/import-json` | Multipart : champ `file` (fichier .json). Décode + stocke HTML + écrit chaque asset dans `assets/`. |
| GET | `/api/templates/:id/export-html` | Retourne le HTML raw, `Content-Type: text/html`, header `Content-Disposition: attachment` |
| GET | `/api/templates/:id/export-json` | Retourne JSON auto-contenu (HTML + assets base64) |
| PATCH | `/api/templates/:id` | Modifier `nom`, `description`, `html`, `par_defaut` |
| DELETE | `/api/templates/:id` | Refusé (HTTP 409) si c'est le seul template par défaut |
| POST | `/api/templates/assets` | Upload asset (multipart, champ `file`) — sauvegardé dans `assets/{filename}` |
| GET | `/api/templates/assets/:filename` | Sert le fichier asset |
| DELETE | `/api/templates/assets/:filename` | Supprime un asset |
| POST | `/api/agents/:id/generate-card` | Assigne un `num_carte` à l'agent s'il n'en a pas. Format `NE-POL-{YYYY}{NNNN}` (NNNN = max + 1 pour l'année). Retourne agent à jour. |

### 6.4 Génération du `num_carte`

Backend SQL :
```sql
-- Le prochain numéro pour l'année courante
SELECT COALESCE(
  MAX(CAST(SUBSTR(num_carte, INSTR(num_carte, '-POL-') + 5 + 4) AS INTEGER)),
  0
) + 1 AS next_seq
FROM agent
WHERE num_carte LIKE 'NE-POL-' || strftime('%Y','now') || '%';
```

Puis format : `NE-POL-{YYYY}{NNNN}` avec NNNN sur 4 chiffres (zero-padded).

Si l'agent a déjà un `num_carte`, on **ne le change pas** (réimpression d'une carte = même numéro). L'endpoint est idempotent.

## 7. Modifications frontend

### 7.1 Nouvelle page `/admin/templates`

Tableau des templates :
- Colonnes : nom, description, par défaut (toggle Switch), date import, actions
- Bouton "+ Importer un template" → modale avec 2 boutons : "Importer HTML (.html)" et "Importer pack (.json)"
- Actions par ligne : ✏️ modifier (nom/description + textarea HTML), ⬇️ exporter (menu HTML/JSON), 🗑️ supprimer
- Section dépliable "Assets" : tableau des fichiers `assets/` + bouton "Téléverser asset"

Pas d'aperçu visuel dans cette page MVP — l'utilisateur teste en générant une carte sur un agent réel. L'aperçu/éditeur visuel est une feature future.

### 7.2 Nouveau menu

Ajouter dans `components/layout/app-sidebar.tsx`, section "Référentiels" (entre Grades et Corps) ou nouvelle section "Templates" :
- "Templates" → `/admin/templates`

### 7.3 Moteur de substitution `lib/template-engine.ts`

```ts
export interface AgentTemplateVars { /* toutes les variables documentées */ }

export function buildTemplateVars(
  agent: Agent,
  grade: Grade | undefined,
  corps: Corps | undefined,
  options?: { lieu_emission?: string }
): AgentTemplateVars { ... }

export function substituteVariables(html: string, vars: Record<string, string>): string {
  // 1. Remplace {{var}}
  // 2. Remplace ${var}
  // 3. Remplace $var (avec lookahead non-alphanumérique)
}
```

Pour `photo_url` :
- Si `agent.photo_path` est non-null → `http://127.0.0.1:8765/api/photos/{matricule}`
- Sinon → data URI d'un placeholder gris avec initiales (généré via Canvas API côté client)

### 7.4 Générateur PDF `lib/card-pdf-generator.ts`

```ts
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

export async function generateCardPdf(htmlContent: string, pageWidthMm = 85, pageHeightMm = 130): Promise<Uint8Array> {
  // 1. Créer un iframe caché, sandbox, dimensions A4 ou matching pageSize
  // 2. Écrire le HTML
  // 3. Attendre que les images soient chargées (document.fonts.ready + img.complete)
  // 4. Pour chaque <section class="page"> :
  //    - html2canvas(section, { scale: 3 }) → canvas
  //    - PDF.addPage avec dimensions exactes
  //    - PDF.addImage(canvas.toDataURL('image/jpeg', 0.95), ...)
  // 5. Retourner pdf.output('arraybuffer')
}

export function downloadPdf(bytes: Uint8Array, filename: string): void { ... }
```

Dépendances à installer côté frontend : `html2canvas`, `jspdf` (déjà packagés ailleurs, mais pas dans ce projet — à ajouter).

### 7.5 Intégration sur la fiche agent

Modifier `components/agents/agent-detail.tsx` :
- Le bouton "Générer carte" devient actif
- Au clic :
  1. `await agentsApi.generateCard(agent.id)` (POST `/api/agents/{id}/generate-card`) → reçoit agent à jour avec `num_carte`
  2. `await templatesApi.getDefault()` → template par défaut, ou erreur si aucun
  3. `const vars = buildTemplateVars(agentUpdated, grade, corps)`
  4. `const html = substituteVariables(template.html, vars)`
  5. `const pdf = await generateCardPdf(html)`
  6. `downloadPdf(pdf, \`carte-${agent.matricule}.pdf\`)`
  7. Notification succès

Si aucun template par défaut : notification rouge "Aucun template par défaut configuré. Importez-en un dans /admin/templates."

## 8. Format JSON du template (export complet)

```json
{
  "format_version": "1.0",
  "nom": "Carte Police Standard",
  "description": "Carte d'identité professionnelle Police Nationale",
  "exported_at": "2026-05-18T14:30:00Z",
  "html": "<!DOCTYPE html>...",
  "assets": [
    {
      "filename": "recto-bg.jpg",
      "mime": "image/jpeg",
      "data_base64": "/9j/4AAQSkZJ..."
    },
    {
      "filename": "verso-bg.jpg",
      "mime": "image/jpeg",
      "data_base64": "/9j/4AAQSkZJ..."
    }
  ]
}
```

Tailles attendues : un pack JSON typique avec 2 fonds JPEG haute résolution = 200-500 KB.

## 9. Workflow utilisateur complet

```
ÉTAPE 1 — Préparation (une fois)
  1. Admin ouvre l'app
  2. Va dans /admin/templates
  3. Clique "+ Importer un template" → choisit "Importer HTML"
  4. Sélectionne carte-police-standard.html (préalablement écrit dans un éditeur)
  5. Saisit le nom "Carte Police Standard"
  6. Le template apparaît dans la liste
  7. Active le toggle "Par défaut" sur cette ligne
  8. Onglet Assets → "Téléverser asset" → upload recto-bg.jpg et verso-bg.jpg

ÉTAPE 2 — Génération d'une carte (récurrent)
  1. Va dans /agents, ouvre la fiche d'un agent
  2. Clique "Générer carte"
  3. Le backend assigne un num_carte si pas déjà → "NE-POL-20260001"
  4. Le frontend charge le template par défaut + assets + données agent
  5. Substitue les variables, rasterise via html2canvas, assemble en PDF
  6. Le PDF se télécharge automatiquement
```

## 10. Tests (backend uniquement, frontend manuel)

### Tests Rust à ajouter dans `apps/police/tests.rs` (en suivant le pattern existant)

- `test_list_templates_empty` : GET `/api/templates` → 200 avec `[]`
- `test_create_template_valid` : POST avec HTML valide → 201
- `test_create_template_unique_name` : 2 POST avec même `nom` → second renvoie 409
- `test_par_defaut_swap` : créer template A avec `par_defaut=true`, puis créer template B avec `par_defaut=true` → vérifier qu'après le 2e POST, A a `par_defaut=false` et B a `par_defaut=true` (un seul à la fois)
- `test_export_html_returns_raw` : GET `/api/templates/{id}/export-html` retourne le HTML brut
- `test_export_json_includes_assets` : créer template + uploader 1 asset + export-json → JSON contient l'asset en base64
- `test_import_json_creates_template_and_assets` : POST `/api/templates/import-json` avec un payload contenant un asset → template créé ET fichier asset présent sur disque
- `test_delete_only_default_returns_409` : tenter de supprimer le seul template par défaut → 409
- `test_delete_non_default_succeeds` : supprimer un template non-par-défaut → 204
- `test_generate_card_assigns_num_carte` : POST `/api/agents/{id}/generate-card` sur agent sans num_carte → assigne `NE-POL-2026XXXX`
- `test_generate_card_idempotent` : 2e appel sur agent avec num_carte → renvoie le même num
- `test_generate_card_increments_sequence` : créer 3 agents, générer cartes → 0001, 0002, 0003

Total : **~11 nouveaux tests backend.**

### Frontend
Pas de tests unitaires (cohérent avec le MVP). Vérification manuelle :
- Import HTML, import JSON, export HTML, export JSON, toggle par_defaut, suppression
- Génération carte sur 3 agents (avec/sans photo, avec/sans groupe sanguin)
- Erreur si aucun template par défaut

## 11. Hors-scope (versions futures)

- **Éditeur visuel de template** (drag-drop) — annoncé pour plus tard
- **Aperçu (preview)** du template dans la page d'admin
- **Génération batch** : impression de plusieurs agents en un seul PDF (suite logique facile)
- **Stockage du PDF généré** sur disque (archive consultable depuis l'historique)
- **Variables conditionnelles** : `{{#if photo}}...{{/if}}` (Mustache complet)
- **Filtres** : `{{date_naissance | format:"DD/MM"}}`
- **Templates multi-pages** au-delà de recto+verso (6 pages, fascicule)
- **Validation HTML** côté backend (XSS, balises interdites)
- **Versioning** des templates (historique des modifications)
- **Tampon/signature dynamique** (image stockée + clé chiffrée)
- **QR code** sur la carte avec données encodées

## 12. Critères de succès

L'implémentation est considérée comme terminée quand :
1. L'admin peut importer un template `.html` ou `.json` depuis le UI
2. L'admin peut exporter un template en `.html` ou `.json`
3. Un template peut être marqué "par défaut", un seul à la fois
4. Sur la fiche d'un agent, le bouton "Générer carte" produit un PDF téléchargé
5. Le PDF a 2 pages (recto + verso) avec toutes les variables substituées correctement
6. Le `num_carte` est assigné automatiquement et persisté en DB
7. Une réimpression utilise le même `num_carte`
8. Les 11 tests backend passent

## 13. Points ouverts pour la revue

- **Lieu d'émission par défaut** : "Niamey" en dur, ou configurable dans `/parametres` ?
  - Décision proposée : configurable, stocké dans une nouvelle table `app_settings` (clé/valeur) — couvert dans une mini-tâche
- **Génération du `num_carte` côté backend vs côté frontend** : actuellement côté backend pour atomicité (pas de race condition). OK
- **Format de page** : 85 × 130 mm hardcodé dans le PDF generator OU lu depuis le `@page` CSS du template ?
  - Décision proposée : MVP = hardcodé 85 × 130 mm avec une const exportée. Phase 2 : parser le CSS.
- **Stockage du HTML dans la DB ou dans un fichier ?** : DB choisi pour simplicité. Un template fait typiquement <100 KB, OK pour SQLite.
- **Validation `html` à l'import** : pour MVP, on accepte n'importe quel HTML (l'admin est de confiance). Phase 2 : sanitization optionnelle.
