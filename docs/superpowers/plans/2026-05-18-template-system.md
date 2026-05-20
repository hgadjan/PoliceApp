# Système de templates HTML — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permettre l'import/export de templates HTML personnalisables, leur application aux données d'un agent (substitution de variables) et la génération du PDF de la carte d'identité professionnelle via html2canvas + jsPDF.

**Architecture:** Backend Rust (axum + sqlx) avec nouvelle table `template` + colonne `num_carte` sur agent + endpoints CRUD + import/export HTML+JSON + gestion d'assets sur disque. Frontend Next.js avec page `/templates`, moteur de substitution de variables (3 syntaxes : `{{var}}`, `${var}`, `$var`), générateur PDF via html2canvas+jsPDF, intégration sur fiche agent.

**Tech Stack:** Rust + axum 0.7 + sqlx 0.8 (SQLite), Next.js 15 + Mantine 9 + TanStack Query, `html2canvas` + `jspdf` côté client. TDD complet côté backend (11 nouveaux tests), vérification manuelle côté frontend.

**Spec source :** [`docs/superpowers/specs/2026-05-18-template-system-design.md`](../specs/2026-05-18-template-system-design.md)

**Pré-requis :**
- Le MVP PoliceApp est livré (commit `f5d565a` + build OK).
- `python3.11` pour les tests Django backend (Tauri uses `cargo test`, no Python needed here)
- Crate library : `policeapp_lib` (confirmed)
- Working directory : `/Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/`

---

## Structure des fichiers

### Backend (Rust)

```
Création :
  src-tauri/migrations/0003_templates.sql          template table + num_carte column
  src-tauri/src/models/template.rs                 Template + TemplateInput + TemplatePatch
  src-tauri/src/api/templates.rs                   list/get/create/patch/delete + par_defaut swap
  src-tauri/src/api/template_io.rs                 import-html, import-json, export-html, export-json
  src-tauri/src/api/template_assets.rs             upload, serve, delete assets
  src-tauri/src/api/cards.rs                       generate-card endpoint (num_carte assignment)
  src-tauri/tests/templates_api.rs                 ~11 nouveaux tests

Modification :
  src-tauri/src/models/agent.rs                    +num_carte field
  src-tauri/src/models/mod.rs                      +pub mod template;
  src-tauri/src/api/mod.rs                         +pub mod templates / template_io / template_assets / cards;
  src-tauri/src/server.rs                          +routes templates, assets, generate-card
  src-tauri/src/db/mod.rs                          +templates_assets_dir() function
```

### Frontend (Next.js)

```
Création :
  types/template.ts                                Template, TemplateInput, TemplateJson
  lib/api/templates.ts                             templatesApi (CRUD + import/export + assets)
  lib/api/cards.ts                                 cardsApi (generate-card)
  hooks/use-templates.ts                           useTemplates, useDefaultTemplate, mutations
  lib/template-engine.ts                           buildTemplateVars, substituteVariables
  lib/card-pdf-generator.ts                        generateCardPdf, downloadPdf
  components/templates/templates-table.tsx
  components/templates/template-import-modal.tsx
  components/templates/template-edit-modal.tsx
  components/templates/template-assets-section.tsx
  app/templates/page.tsx

Modification :
  package.json                                     +html2canvas +jspdf
  components/agents/agent-detail.tsx               "Générer carte" devient actif
  components/layout/app-sidebar.tsx                +entry "Templates"
  types/agent.ts                                   +num_carte field
  lib/api/agents.ts                                +generateCard helper
  hooks/use-agents.ts                              +useGenerateCard mutation
```

---

## TASK 1 : Migration — table `template` + colonne `num_carte`

**Files:**
- Create: `src-tauri/migrations/0003_templates.sql`

### Step 1 : Créer la migration

```sql
-- src-tauri/migrations/0003_templates.sql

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

CREATE TRIGGER template_updated_at AFTER UPDATE ON template
BEGIN
    UPDATE template SET updated_at = datetime('now') WHERE id = NEW.id;
END;

ALTER TABLE agent ADD COLUMN num_carte TEXT;
CREATE UNIQUE INDEX idx_agent_num_carte ON agent(num_carte) WHERE num_carte IS NOT NULL;
```

### Step 2 : Appliquer la migration (en lançant les tests, qui réinitialisent une DB en mémoire)

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/src-tauri
cargo check 2>&1 | tail -5
cargo test -- --test-threads=1 2>&1 | tail -10
```

Expected : compile clean, **14 tests passent** (les existants — la migration s'applique mais aucun nouveau test n'utilise les nouvelles tables/colonnes pour l'instant).

### Step 3 : Commit

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
git add src-tauri/migrations/0003_templates.sql
git commit -m "feat(db): add template table and num_carte column on agent"
```

---

## TASK 2 : Backend — Templates CRUD + par_defaut swap (TDD)

**Files:**
- Create: `src-tauri/src/models/template.rs`
- Create: `src-tauri/src/api/templates.rs`
- Modify: `src-tauri/src/models/mod.rs`, `src-tauri/src/api/mod.rs`, `src-tauri/src/server.rs`
- Create: `src-tauri/tests/templates_api.rs`

### Step 1 : Créer `src-tauri/src/models/template.rs`

```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Template {
    pub id: i64,
    pub nom: String,
    pub description: Option<String>,
    pub html: String,
    pub par_defaut: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
pub struct TemplateInput {
    pub nom: String,
    pub description: Option<String>,
    pub html: String,
    #[serde(default)]
    pub par_defaut: bool,
}

#[derive(Debug, Deserialize)]
pub struct TemplatePatch {
    pub nom: Option<String>,
    pub description: Option<String>,
    pub html: Option<String>,
    pub par_defaut: Option<bool>,
}
```

### Step 2 : Créer `src-tauri/src/api/templates.rs`

```rust
use crate::error::{AppError, AppResult};
use crate::models::template::{Template, TemplateInput, TemplatePatch};
use crate::server::AppState;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::Json;
use std::sync::Arc;

pub async fn list(State(s): State<Arc<AppState>>) -> AppResult<Json<Vec<Template>>> {
    let items = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template ORDER BY nom"
    ).fetch_all(&s.pool).await?;
    Ok(Json(items))
}

pub async fn get_one(State(s): State<Arc<AppState>>, Path(id): Path<i64>) -> AppResult<Json<Template>> {
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE id = ?1"
    ).bind(id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;
    Ok(Json(t))
}

pub async fn get_default(State(s): State<Arc<AppState>>) -> AppResult<Json<Template>> {
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE par_defaut = 1"
    ).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;
    Ok(Json(t))
}

pub async fn create(State(s): State<Arc<AppState>>, Json(input): Json<TemplateInput>) -> AppResult<(StatusCode, Json<Template>)> {
    let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM template WHERE nom = ?1")
        .bind(&input.nom).fetch_optional(&s.pool).await?;
    if exists.is_some() {
        return Err(AppError::Conflict(format!("template '{}' déjà existant", input.nom)));
    }
    let mut tx = s.pool.begin().await?;
    if input.par_defaut {
        sqlx::query("UPDATE template SET par_defaut = 0 WHERE par_defaut = 1").execute(&mut *tx).await?;
    }
    let id: (i64,) = sqlx::query_as(
        "INSERT INTO template (nom, description, html, par_defaut) VALUES (?1, ?2, ?3, ?4) RETURNING id"
    ).bind(&input.nom).bind(&input.description).bind(&input.html).bind(input.par_defaut as i64)
        .fetch_one(&mut *tx).await?;
    tx.commit().await?;
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE id = ?1"
    ).bind(id.0).fetch_one(&s.pool).await?;
    Ok((StatusCode::CREATED, Json(t)))
}

pub async fn patch(State(s): State<Arc<AppState>>, Path(id): Path<i64>, Json(input): Json<TemplatePatch>) -> AppResult<Json<Template>> {
    let _: (i64,) = sqlx::query_as("SELECT id FROM template WHERE id = ?1")
        .bind(id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;
    let mut tx = s.pool.begin().await?;
    if let Some(true) = input.par_defaut {
        sqlx::query("UPDATE template SET par_defaut = 0 WHERE par_defaut = 1 AND id != ?1").bind(id).execute(&mut *tx).await?;
    }
    sqlx::query(
        "UPDATE template SET
            nom = COALESCE(?1, nom),
            description = COALESCE(?2, description),
            html = COALESCE(?3, html),
            par_defaut = COALESCE(?4, par_defaut)
        WHERE id = ?5"
    ).bind(&input.nom).bind(&input.description).bind(&input.html)
        .bind(input.par_defaut.map(|b| b as i64)).bind(id)
        .execute(&mut *tx).await?;
    tx.commit().await?;
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE id = ?1"
    ).bind(id).fetch_one(&s.pool).await?;
    Ok(Json(t))
}

pub async fn delete_(State(s): State<Arc<AppState>>, Path(id): Path<i64>) -> AppResult<StatusCode> {
    let existing: Option<(bool,)> = sqlx::query_as("SELECT par_defaut FROM template WHERE id = ?1")
        .bind(id).fetch_optional(&s.pool).await?;
    let is_default = existing.ok_or(AppError::NotFound)?.0;
    if is_default {
        let total: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM template").fetch_one(&s.pool).await?;
        if total.0 == 1 {
            return Err(AppError::Conflict("Impossible de supprimer le seul template existant marqué par défaut".into()));
        }
    }
    sqlx::query("DELETE FROM template WHERE id = ?1").bind(id).execute(&s.pool).await?;
    Ok(StatusCode::NO_CONTENT)
}
```

### Step 3 : Brancher dans `src/models/mod.rs` et `src/api/mod.rs`

Ajouter à `src-tauri/src/models/mod.rs` :
```rust
pub mod template;
```

Ajouter à `src-tauri/src/api/mod.rs` :
```rust
pub mod templates;
```

### Step 4 : Brancher les routes dans `src/server.rs::build_router`

Ajouter, après les routes existantes (et avant `.with_state`) :
```rust
.route("/api/templates", get(api::templates::list).post(api::templates::create))
.route("/api/templates/default", get(api::templates::get_default))
.route("/api/templates/:id", get(api::templates::get_one).patch(api::templates::patch).delete(api::templates::delete_))
```

S'assurer que `axum::routing::{get, patch};` est dans les imports en haut du fichier.

### Step 5 : Écrire les tests `src-tauri/tests/templates_api.rs`

```rust
use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;
use policeapp_lib::{db, server::{build_router, AppState}};

async fn make_app() -> axum::Router {
    let pool = db::init_test_pool().await.unwrap();
    build_router(AppState { pool })
}

fn req(method: Method, uri: &str, body: Option<Value>) -> Request<Body> {
    let mut r = Request::builder().method(method).uri(uri);
    if body.is_some() { r = r.header("content-type", "application/json"); }
    r.body(body.map(|v| Body::from(v.to_string())).unwrap_or(Body::empty())).unwrap()
}

async fn read(resp: axum::http::Response<Body>) -> Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn test_list_templates_empty() {
    let app = make_app().await;
    let resp = app.oneshot(req(Method::GET, "/api/templates", None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = read(resp).await;
    assert!(body.as_array().unwrap().is_empty());
}

#[tokio::test]
async fn test_create_template_valid() {
    let app = make_app().await;
    let payload = json!({"nom": "T1", "html": "<html></html>"});
    let resp = app.oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);
    let created = read(resp).await;
    assert_eq!(created["nom"], "T1");
    assert_eq!(created["par_defaut"], false);
}

#[tokio::test]
async fn test_create_template_unique_name() {
    let app = make_app().await;
    let payload = json!({"nom": "T1", "html": "<html></html>"});
    let r1 = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload.clone()))).await.unwrap();
    assert_eq!(r1.status(), StatusCode::CREATED);
    let r2 = app.oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    assert_eq!(r2.status(), StatusCode::CONFLICT);
}

#[tokio::test]
async fn test_par_defaut_swap() {
    let app = make_app().await;
    let a = json!({"nom": "A", "html": "<a/>", "par_defaut": true});
    let b = json!({"nom": "B", "html": "<b/>", "par_defaut": true});
    let ra = app.clone().oneshot(req(Method::POST, "/api/templates", Some(a))).await.unwrap();
    let id_a = read(ra).await["id"].as_i64().unwrap();
    let _rb = app.clone().oneshot(req(Method::POST, "/api/templates", Some(b))).await.unwrap();

    // After creating B as par_defaut, A must no longer be par_defaut
    let resp_a = app.clone().oneshot(req(Method::GET, &format!("/api/templates/{}", id_a), None)).await.unwrap();
    let body_a = read(resp_a).await;
    assert_eq!(body_a["par_defaut"], false);

    let resp_default = app.oneshot(req(Method::GET, "/api/templates/default", None)).await.unwrap();
    assert_eq!(resp_default.status(), StatusCode::OK);
    let dft = read(resp_default).await;
    assert_eq!(dft["nom"], "B");
}

#[tokio::test]
async fn test_get_default_404_if_none() {
    let app = make_app().await;
    let resp = app.oneshot(req(Method::GET, "/api/templates/default", None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn test_delete_only_default_returns_409() {
    let app = make_app().await;
    let payload = json!({"nom": "Solo", "html": "<x/>", "par_defaut": true});
    let r = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();
    let resp = app.oneshot(req(Method::DELETE, &format!("/api/templates/{}", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::CONFLICT);
}

#[tokio::test]
async fn test_delete_non_default_succeeds() {
    let app = make_app().await;
    let payload = json!({"nom": "Maybe", "html": "<x/>"});
    let r = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();
    let resp = app.oneshot(req(Method::DELETE, &format!("/api/templates/{}", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);
}
```

### Step 6 : Lancer les tests

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/src-tauri
cargo test --test templates_api -- --test-threads=1 2>&1 | tail -15
```

Expected : 7 tests passent.

Run aussi toute la suite : `cargo test -- --test-threads=1`
Expected : 14 + 7 = 21 tests.

### Step 7 : Commit

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
git add -A
git commit -m "feat(api): add templates CRUD with par_defaut swap (7 tests)"
```

---

## TASK 3 : Backend — Import/Export HTML + JSON + assets (TDD)

**Files:**
- Create: `src-tauri/src/api/template_io.rs`
- Create: `src-tauri/src/api/template_assets.rs`
- Modify: `src-tauri/src/api/mod.rs`, `src-tauri/src/server.rs`, `src-tauri/src/db/mod.rs`
- Modify: `src-tauri/tests/templates_api.rs` (ajout de tests)

### Step 1 : Ajouter `templates_assets_dir()` à `src-tauri/src/db/mod.rs`

À la fin du fichier (après `photos_dir()`) :

```rust
/// Retourne le chemin du dossier `templates/assets/` à côté de la DB.
pub fn templates_assets_dir() -> Result<PathBuf> {
    let proj = ProjectDirs::from("ne.gov", "PoliceApp", "PoliceApp")
        .context("Impossible de résoudre le dossier app data")?;
    let dir = proj.data_dir().join("templates").join("assets");
    std::fs::create_dir_all(&dir)
        .with_context(|| format!("Création du dossier {:?} impossible", dir))?;
    Ok(dir)
}
```

### Step 2 : Créer `src-tauri/src/api/template_io.rs`

```rust
use crate::db::templates_assets_dir;
use crate::error::{AppError, AppResult};
use crate::models::template::Template;
use crate::server::AppState;
use axum::body::Body;
use axum::extract::{Multipart, Path, State};
use axum::http::{header, StatusCode};
use axum::response::Response;
use axum::Json;
use base64::Engine as _;
use base64::engine::general_purpose::STANDARD as B64;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

#[derive(Serialize, Deserialize)]
pub struct AssetEntry {
    pub filename: String,
    pub mime: String,
    pub data_base64: String,
}

#[derive(Serialize, Deserialize)]
pub struct TemplateJsonExport {
    pub format_version: String,
    pub nom: String,
    pub description: Option<String>,
    pub exported_at: String,
    pub html: String,
    pub assets: Vec<AssetEntry>,
}

pub async fn import_html(
    State(s): State<Arc<AppState>>,
    mut multipart: Multipart,
) -> AppResult<(StatusCode, Json<Template>)> {
    let mut nom: Option<String> = None;
    let mut html: Option<String> = None;
    let mut description: Option<String> = None;

    while let Some(field) = multipart.next_field().await.map_err(|e| AppError::BadRequest(e.to_string()))? {
        match field.name() {
            Some("nom") => nom = Some(field.text().await.map_err(|e| AppError::BadRequest(e.to_string()))?),
            Some("description") => description = Some(field.text().await.map_err(|e| AppError::BadRequest(e.to_string()))?),
            Some("file") => {
                let bytes = field.bytes().await.map_err(|e| AppError::BadRequest(e.to_string()))?;
                html = Some(String::from_utf8(bytes.to_vec()).map_err(|e| AppError::BadRequest(format!("HTML invalide : {}", e)))?);
            }
            _ => {}
        }
    }
    let nom = nom.ok_or_else(|| AppError::BadRequest("Champ 'nom' manquant".into()))?;
    let html = html.ok_or_else(|| AppError::BadRequest("Champ 'file' (HTML) manquant".into()))?;

    let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM template WHERE nom = ?1")
        .bind(&nom).fetch_optional(&s.pool).await?;
    if exists.is_some() {
        return Err(AppError::Conflict(format!("template '{}' déjà existant", nom)));
    }

    let id: (i64,) = sqlx::query_as("INSERT INTO template (nom, description, html, par_defaut) VALUES (?1, ?2, ?3, 0) RETURNING id")
        .bind(&nom).bind(&description).bind(&html).fetch_one(&s.pool).await?;
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE id = ?1"
    ).bind(id.0).fetch_one(&s.pool).await?;
    Ok((StatusCode::CREATED, Json(t)))
}

pub async fn import_json(
    State(s): State<Arc<AppState>>,
    mut multipart: Multipart,
) -> AppResult<(StatusCode, Json<Template>)> {
    let mut payload_bytes: Option<Vec<u8>> = None;
    while let Some(field) = multipart.next_field().await.map_err(|e| AppError::BadRequest(e.to_string()))? {
        if field.name() == Some("file") {
            payload_bytes = Some(field.bytes().await.map_err(|e| AppError::BadRequest(e.to_string()))?.to_vec());
            break;
        }
    }
    let bytes = payload_bytes.ok_or_else(|| AppError::BadRequest("Champ 'file' manquant".into()))?;
    let payload: TemplateJsonExport = serde_json::from_slice(&bytes)
        .map_err(|e| AppError::BadRequest(format!("JSON invalide : {}", e)))?;

    let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM template WHERE nom = ?1")
        .bind(&payload.nom).fetch_optional(&s.pool).await?;
    if exists.is_some() {
        return Err(AppError::Conflict(format!("template '{}' déjà existant", payload.nom)));
    }

    // Décoder et écrire les assets
    let dir = templates_assets_dir().map_err(AppError::Internal)?;
    for asset in &payload.assets {
        let data = B64.decode(&asset.data_base64)
            .map_err(|e| AppError::BadRequest(format!("Asset '{}' base64 invalide : {}", asset.filename, e)))?;
        // Nettoyer le filename — pas de traversée de chemin
        let safe_name = std::path::Path::new(&asset.filename)
            .file_name().ok_or_else(|| AppError::BadRequest(format!("filename '{}' invalide", asset.filename)))?
            .to_string_lossy().to_string();
        std::fs::write(dir.join(&safe_name), &data)?;
    }

    let id: (i64,) = sqlx::query_as("INSERT INTO template (nom, description, html, par_defaut) VALUES (?1, ?2, ?3, 0) RETURNING id")
        .bind(&payload.nom).bind(&payload.description).bind(&payload.html).fetch_one(&s.pool).await?;
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE id = ?1"
    ).bind(id.0).fetch_one(&s.pool).await?;
    Ok((StatusCode::CREATED, Json(t)))
}

pub async fn export_html(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE id = ?1"
    ).bind(id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;
    let safe_name = t.nom.replace(['/', '\\', '\0'], "_");
    Ok(Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "text/html; charset=utf-8")
        .header(header::CONTENT_DISPOSITION, format!("attachment; filename=\"{}.html\"", safe_name))
        .body(Body::from(t.html))
        .unwrap())
}

pub async fn export_json(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    let t: Template = sqlx::query_as::<_, Template>(
        "SELECT id, nom, description, html, par_defaut as \"par_defaut: bool\", created_at, updated_at FROM template WHERE id = ?1"
    ).bind(id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;

    // Lire tous les assets présents sur disque (on les embarque tous — l'utilisateur fait le ménage avant export s'il veut filtrer)
    let dir = templates_assets_dir().map_err(AppError::Internal)?;
    let mut assets = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for entry in entries.flatten() {
            if entry.path().is_file() {
                let filename = entry.file_name().to_string_lossy().to_string();
                let data = std::fs::read(entry.path())?;
                let mime = mime_from_ext(&filename);
                assets.push(AssetEntry {
                    filename,
                    mime,
                    data_base64: B64.encode(&data),
                });
            }
        }
    }

    let payload = TemplateJsonExport {
        format_version: "1.0".to_string(),
        nom: t.nom.clone(),
        description: t.description,
        exported_at: chrono::Utc::now().to_rfc3339(),
        html: t.html,
        assets,
    };

    let json = serde_json::to_string_pretty(&payload).map_err(|e| AppError::Internal(e.into()))?;
    let safe_name = t.nom.replace(['/', '\\', '\0'], "_");
    Ok(Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "application/json; charset=utf-8")
        .header(header::CONTENT_DISPOSITION, format!("attachment; filename=\"{}.json\"", safe_name))
        .body(Body::from(json))
        .unwrap())
}

fn mime_from_ext(filename: &str) -> String {
    let ext = filename.rsplit('.').next().unwrap_or("").to_lowercase();
    match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        _ => "application/octet-stream",
    }.to_string()
}
```

### Step 3 : Ajouter `base64` et `chrono` aux deps

Vérifier `src-tauri/Cargo.toml` : `chrono` est déjà présent. Il faut ajouter `base64` :

Run :
```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/src-tauri
cargo add base64
```

### Step 4 : Créer `src-tauri/src/api/template_assets.rs`

```rust
use crate::db::templates_assets_dir;
use crate::error::{AppError, AppResult};
use crate::server::AppState;
use axum::body::Body;
use axum::extract::{Multipart, Path, State};
use axum::http::{header, StatusCode};
use axum::response::Response;
use axum::Json;
use serde_json::json;
use std::sync::Arc;

const MAX_ASSET_SIZE: usize = 10 * 1024 * 1024; // 10 MB

pub async fn upload(
    State(_s): State<Arc<AppState>>,
    mut multipart: Multipart,
) -> AppResult<Json<serde_json::Value>> {
    let dir = templates_assets_dir().map_err(AppError::Internal)?;
    let mut saved: Option<String> = None;
    while let Some(field) = multipart.next_field().await.map_err(|e| AppError::BadRequest(e.to_string()))? {
        if field.name() == Some("file") {
            let raw_name = field.file_name().ok_or_else(|| AppError::BadRequest("filename manquant".into()))?.to_string();
            let safe_name = std::path::Path::new(&raw_name).file_name()
                .ok_or_else(|| AppError::BadRequest(format!("filename '{}' invalide", raw_name)))?
                .to_string_lossy().to_string();
            let bytes = field.bytes().await.map_err(|e| AppError::BadRequest(e.to_string()))?;
            if bytes.len() > MAX_ASSET_SIZE {
                return Err(AppError::BadRequest(format!("Asset trop volumineux ({}B > {}B)", bytes.len(), MAX_ASSET_SIZE)));
            }
            std::fs::write(dir.join(&safe_name), &bytes)?;
            saved = Some(safe_name);
            break;
        }
    }
    let filename = saved.ok_or_else(|| AppError::BadRequest("Champ 'file' manquant".into()))?;
    Ok(Json(json!({"filename": filename})))
}

pub async fn list(State(_s): State<Arc<AppState>>) -> AppResult<Json<serde_json::Value>> {
    let dir = templates_assets_dir().map_err(AppError::Internal)?;
    let mut files = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for entry in entries.flatten() {
            if entry.path().is_file() {
                let metadata = entry.metadata().ok();
                files.push(json!({
                    "filename": entry.file_name().to_string_lossy(),
                    "size": metadata.as_ref().map(|m| m.len()).unwrap_or(0),
                }));
            }
        }
    }
    Ok(Json(json!(files)))
}

pub async fn serve(
    State(_s): State<Arc<AppState>>,
    Path(filename): Path<String>,
) -> AppResult<Response> {
    let safe_name = std::path::Path::new(&filename).file_name()
        .ok_or_else(|| AppError::BadRequest(format!("filename '{}' invalide", filename)))?
        .to_string_lossy().to_string();
    let dir = templates_assets_dir().map_err(AppError::Internal)?;
    let full = dir.join(&safe_name);
    let bytes = std::fs::read(&full).map_err(|_| AppError::NotFound)?;
    let mime = match safe_name.rsplit('.').next().unwrap_or("").to_lowercase().as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        _ => "application/octet-stream",
    };
    Ok(Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, mime)
        .body(Body::from(bytes))
        .unwrap())
}

pub async fn delete_(
    State(_s): State<Arc<AppState>>,
    Path(filename): Path<String>,
) -> AppResult<StatusCode> {
    let safe_name = std::path::Path::new(&filename).file_name()
        .ok_or_else(|| AppError::BadRequest(format!("filename '{}' invalide", filename)))?
        .to_string_lossy().to_string();
    let dir = templates_assets_dir().map_err(AppError::Internal)?;
    let full = dir.join(&safe_name);
    if !full.exists() { return Err(AppError::NotFound); }
    std::fs::remove_file(&full)?;
    Ok(StatusCode::NO_CONTENT)
}
```

### Step 5 : Brancher modules + routes

`src-tauri/src/api/mod.rs` :
```rust
pub mod templates;
pub mod template_io;
pub mod template_assets;
```

`src-tauri/src/server.rs::build_router` — ajouter :
```rust
.route("/api/templates/import-html", axum::routing::post(api::template_io::import_html))
.route("/api/templates/import-json", axum::routing::post(api::template_io::import_json))
.route("/api/templates/:id/export-html", get(api::template_io::export_html))
.route("/api/templates/:id/export-json", get(api::template_io::export_json))
.route("/api/templates/assets", get(api::template_assets::list).post(api::template_assets::upload))
.route("/api/templates/assets/:filename", get(api::template_assets::serve).delete(api::template_assets::delete_))
```

### Step 6 : Tests d'import/export — ajouter à `src-tauri/tests/templates_api.rs`

```rust
#[tokio::test]
async fn test_import_html_creates_template() {
    use std::io::Write;
    let app = make_app().await;
    // Construire un multipart manuel : champ "nom" + champ "file" contenant le HTML
    let boundary = "----testboundary";
    let mut body = Vec::new();
    write!(body, "--{}\r\n", boundary).unwrap();
    write!(body, "Content-Disposition: form-data; name=\"nom\"\r\n\r\n").unwrap();
    write!(body, "MyTemplate\r\n").unwrap();
    write!(body, "--{}\r\n", boundary).unwrap();
    write!(body, "Content-Disposition: form-data; name=\"file\"; filename=\"t.html\"\r\n").unwrap();
    write!(body, "Content-Type: text/html\r\n\r\n").unwrap();
    write!(body, "<html><body>{{{{matricule}}}}</body></html>\r\n").unwrap();
    write!(body, "--{}--\r\n", boundary).unwrap();

    let req = Request::builder()
        .method(Method::POST)
        .uri("/api/templates/import-html")
        .header("content-type", format!("multipart/form-data; boundary={}", boundary))
        .body(Body::from(body)).unwrap();

    let resp = app.oneshot(req).await.unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);
    let body = read(resp).await;
    assert_eq!(body["nom"], "MyTemplate");
    assert!(body["html"].as_str().unwrap().contains("{{matricule}}"));
}

#[tokio::test]
async fn test_export_html_returns_raw() {
    let app = make_app().await;
    let payload = json!({"nom": "Exp", "html": "<html>x</html>"});
    let r = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();

    let resp = app.oneshot(req(Method::GET, &format!("/api/templates/{}/export-html", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let ct = resp.headers().get("content-type").unwrap().to_str().unwrap().to_string();
    assert!(ct.contains("text/html"));
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let html = String::from_utf8(bytes.to_vec()).unwrap();
    assert_eq!(html, "<html>x</html>");
}
```

### Step 7 : Lancer les tests

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/src-tauri
cargo test --test templates_api -- --test-threads=1 2>&1 | tail -15
```

Expected : 9 tests passent (7 + 2 nouveaux).

### Step 8 : Commit

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
git add -A
git commit -m "feat(api): add template import/export (HTML + JSON) and asset management (9 tests)"
```

---

## TASK 4 : Backend — `generate-card` endpoint (TDD)

**Files:**
- Create: `src-tauri/src/api/cards.rs`
- Modify: `src-tauri/src/models/agent.rs` (ajout `num_carte`)
- Modify: `src-tauri/src/api/mod.rs`, `src-tauri/src/server.rs`
- Modify: `src-tauri/tests/templates_api.rs` (3 tests num_carte)

### Step 1 : Ajouter `num_carte` au struct Agent dans `src-tauri/src/models/agent.rs`

Modifier la struct `Agent` pour inclure `pub num_carte: Option<String>,` AVANT `created_at`. Aussi mettre à jour `AgentInput` et `AgentPatch` (juste pour consistance, mais on ne les exposera pas dans les payloads — `num_carte` est read-only via les endpoints normaux).

Pour AgentInput / AgentPatch, NE PAS ajouter num_carte (le champ ne doit pas être settable par le client via POST/PATCH ordinaires — uniquement via `/generate-card`).

```rust
// agent.rs — la struct Agent uniquement
#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Agent {
    pub id: i64,
    pub matricule: String,
    pub nom: String,
    pub prenom: String,
    pub date_naissance: String,
    pub lieu_naissance: Option<String>,
    pub sexe: String,
    pub groupe_sanguin: Option<String>,
    pub grade_id: i64,
    pub service: Option<String>,
    pub telephone: Option<String>,
    pub photo_path: Option<String>,
    pub statut: String,
    pub num_carte: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}
```

Vérifier que ça compile (les queries `SELECT * FROM agent` vont maintenant retourner le nouveau champ, donc sqlx::FromRow doit matcher) :

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/src-tauri
cargo check 2>&1 | tail -5
```

### Step 2 : Créer `src-tauri/src/api/cards.rs`

```rust
use crate::error::{AppError, AppResult};
use crate::models::agent::Agent;
use crate::server::AppState;
use axum::extract::{Path, State};
use axum::Json;
use std::sync::Arc;

/// Assigne un numéro de carte (`NE-POL-{YYYY}{NNNN}`) à l'agent s'il n'en a pas déjà un.
/// Idempotent : si l'agent a déjà un num_carte, on le renvoie tel quel.
pub async fn generate_card(
    State(s): State<Arc<AppState>>,
    Path(agent_id): Path<i64>,
) -> AppResult<Json<Agent>> {
    let agent: Agent = sqlx::query_as::<_, Agent>("SELECT * FROM agent WHERE id = ?1")
        .bind(agent_id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;

    if agent.num_carte.is_some() {
        return Ok(Json(agent));
    }

    // Récupérer le max seq de l'année courante
    let year: String = chrono::Utc::now().format("%Y").to_string();
    let prefix = format!("NE-POL-{}", year);

    let max_seq: (Option<i64>,) = sqlx::query_as(
        "SELECT MAX(CAST(SUBSTR(num_carte, ?2) AS INTEGER)) FROM agent WHERE num_carte LIKE ?1 || '%'"
    )
    .bind(&prefix)
    .bind((prefix.len() + 1) as i64) // 1-based SUBSTR
    .fetch_one(&s.pool).await?;

    let next = max_seq.0.unwrap_or(0) + 1;
    let num_carte = format!("{}{:04}", prefix, next);

    sqlx::query("UPDATE agent SET num_carte = ?1 WHERE id = ?2")
        .bind(&num_carte).bind(agent_id).execute(&s.pool).await?;

    let updated: Agent = sqlx::query_as::<_, Agent>("SELECT * FROM agent WHERE id = ?1")
        .bind(agent_id).fetch_one(&s.pool).await?;
    Ok(Json(updated))
}
```

### Step 3 : Brancher

`src-tauri/src/api/mod.rs` :
```rust
pub mod cards;
```

`src-tauri/src/server.rs::build_router` — ajouter avant `.with_state` :
```rust
.route("/api/agents/:id/generate-card", axum::routing::post(api::cards::generate_card))
```

### Step 4 : Tests `generate-card`

Ajouter à `src-tauri/tests/templates_api.rs` (les tests templates et cards sont logiquement liés, on garde un fichier) :

```rust
#[tokio::test]
async fn test_generate_card_assigns_num_carte() {
    let app = make_app().await;
    // Créer agent
    let payload = json!({"matricule": "111", "nom": "A", "prenom": "B",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
    let r = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
    let agent_id = read(r).await["id"].as_i64().unwrap();

    let resp = app.oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", agent_id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let updated = read(resp).await;
    let num = updated["num_carte"].as_str().unwrap();
    assert!(num.starts_with("NE-POL-"), "got: {}", num);
    assert!(num.ends_with("0001"), "got: {}", num);
}

#[tokio::test]
async fn test_generate_card_idempotent() {
    let app = make_app().await;
    let payload = json!({"matricule": "222", "nom": "A", "prenom": "B",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
    let r = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();

    let r1 = app.clone().oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", id), None)).await.unwrap();
    let n1 = read(r1).await["num_carte"].as_str().unwrap().to_string();
    let r2 = app.oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", id), None)).await.unwrap();
    let n2 = read(r2).await["num_carte"].as_str().unwrap().to_string();
    assert_eq!(n1, n2, "must be idempotent");
}

#[tokio::test]
async fn test_generate_card_increments_sequence() {
    let app = make_app().await;
    let mut nums = Vec::new();
    for i in 1..=3 {
        let payload = json!({"matricule": format!("seq-{}", i), "nom": "X", "prenom": "Y",
            "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
        let r = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
        let id = read(r).await["id"].as_i64().unwrap();
        let rg = app.clone().oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", id), None)).await.unwrap();
        nums.push(read(rg).await["num_carte"].as_str().unwrap().to_string());
    }
    // Les 3 numéros doivent être distincts et avoir des suffixes 0001, 0002, 0003
    assert!(nums[0].ends_with("0001"));
    assert!(nums[1].ends_with("0002"));
    assert!(nums[2].ends_with("0003"));
}
```

### Step 5 : Lancer la suite complète

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp/src-tauri
cargo test -- --test-threads=1 2>&1 | tail -10
```

Expected : 14 (existants) + 12 (7+2 templates + 3 cards) = **26 tests**.

### Step 6 : Commit

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
git add -A
git commit -m "feat(api): add generate-card endpoint with idempotent num_carte assignment (3 tests)"
```

---

## TASK 5 : Frontend — Types, services, hooks

**Files:**
- Modify: `package.json` (deps : html2canvas, jspdf)
- Modify: `types/agent.ts`
- Create: `types/template.ts`
- Create: `lib/api/templates.ts`
- Modify: `lib/api/agents.ts`
- Create: `hooks/use-templates.ts`
- Modify: `hooks/use-agents.ts`

### Step 1 : Installer html2canvas + jspdf

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
pnpm add html2canvas jspdf
```

### Step 2 : Ajouter `num_carte` à `types/agent.ts`

Modifier l'interface `Agent` (vers le bas, après `statut`, avant `created_at`) :

```ts
export interface Agent {
  // ... champs existants ...
  statut: Statut;
  num_carte: string | null;   // ← AJOUT
  created_at: string;
  updated_at: string;
}
```

### Step 3 : Créer `types/template.ts`

```ts
// types/template.ts
export interface Template {
  id: number;
  nom: string;
  description: string | null;
  html: string;
  par_defaut: boolean;
  created_at: string;
  updated_at: string;
}

export interface TemplateInput {
  nom: string;
  description?: string | null;
  html: string;
  par_defaut?: boolean;
}

export interface TemplatePatch {
  nom?: string;
  description?: string | null;
  html?: string;
  par_defaut?: boolean;
}

export interface TemplateAsset {
  filename: string;
  size: number;
}
```

### Step 4 : Créer `lib/api/templates.ts`

```ts
// lib/api/templates.ts
import { api, API_BASE } from "./client";
import type { Template, TemplateInput, TemplatePatch, TemplateAsset } from "@/types/template";

export const templatesApi = {
  list: () => api<Template[]>("/api/templates"),
  get: (id: number) => api<Template>(`/api/templates/${id}`),
  getDefault: () => api<Template>("/api/templates/default"),
  create: (data: TemplateInput) => api<Template>("/api/templates", { method: "POST", body: JSON.stringify(data) }),
  patch: (id: number, data: TemplatePatch) => api<Template>(`/api/templates/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (id: number) => api<void>(`/api/templates/${id}`, { method: "DELETE" }),
  importHtml: (nom: string, file: File, description?: string) => {
    const fd = new FormData();
    fd.append("nom", nom);
    if (description) fd.append("description", description);
    fd.append("file", file);
    return api<Template>("/api/templates/import-html", { method: "POST", body: fd });
  },
  importJson: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<Template>("/api/templates/import-json", { method: "POST", body: fd });
  },
  exportHtmlUrl: (id: number) => `${API_BASE}/api/templates/${id}/export-html`,
  exportJsonUrl: (id: number) => `${API_BASE}/api/templates/${id}/export-json`,
  listAssets: () => api<TemplateAsset[]>("/api/templates/assets"),
  uploadAsset: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<{ filename: string }>("/api/templates/assets", { method: "POST", body: fd });
  },
  removeAsset: (filename: string) => api<void>(`/api/templates/assets/${encodeURIComponent(filename)}`, { method: "DELETE" }),
  assetUrl: (filename: string) => `${API_BASE}/api/templates/assets/${encodeURIComponent(filename)}`,
};
```

### Step 5 : Ajouter `generateCard` dans `lib/api/agents.ts`

Ajouter dans l'objet `agentsApi` :

```ts
generateCard: (id: number) => api<Agent>(`/api/agents/${id}/generate-card`, { method: "POST" }),
```

### Step 6 : Créer `hooks/use-templates.ts`

```ts
"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { templatesApi } from "@/lib/api/templates";
import type { TemplateInput, TemplatePatch } from "@/types/template";

export function useTemplates() {
  return useQuery({ queryKey: ["templates"], queryFn: templatesApi.list });
}

export function useDefaultTemplate() {
  return useQuery({
    queryKey: ["template", "default"],
    queryFn: templatesApi.getDefault,
    retry: false,
  });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: TemplateInput) => templatesApi.create(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["templates"] }); qc.invalidateQueries({ queryKey: ["template", "default"] }); },
  });
}

export function useUpdateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: TemplatePatch }) => templatesApi.patch(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["templates"] }); qc.invalidateQueries({ queryKey: ["template", "default"] }); },
  });
}

export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => templatesApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["templates"] }); qc.invalidateQueries({ queryKey: ["template", "default"] }); },
  });
}

export function useImportTemplateHtml() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ nom, file, description }: { nom: string; file: File; description?: string }) =>
      templatesApi.importHtml(nom, file, description),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["templates"] }),
  });
}

export function useImportTemplateJson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => templatesApi.importJson(file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["templates"] }),
  });
}

export function useTemplateAssets() {
  return useQuery({ queryKey: ["template-assets"], queryFn: templatesApi.listAssets });
}

export function useUploadAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => templatesApi.uploadAsset(file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["template-assets"] }),
  });
}

export function useDeleteAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (filename: string) => templatesApi.removeAsset(filename),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["template-assets"] }),
  });
}
```

### Step 7 : Ajouter `useGenerateCard` dans `hooks/use-agents.ts`

```ts
export function useGenerateCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => agentsApi.generateCard(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["agents"] });
      qc.invalidateQueries({ queryKey: ["agent", id] });
    },
  });
}
```

### Step 8 : Vérifier TS

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
pnpm tsc --noEmit 2>&1 | tail -10
```

Expected : pas d'erreur.

### Step 9 : Commit

```bash
git add -A
git commit -m "feat(templates): add types, services, and hooks for templates + generate-card"
```

---

## TASK 6 : Frontend — Template engine + PDF generator

**Files:**
- Create: `lib/template-engine.ts`
- Create: `lib/card-pdf-generator.ts`

### Step 1 : Créer `lib/template-engine.ts`

```ts
// lib/template-engine.ts
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import { API_BASE } from "./api/client";
import { formatDate } from "./format";
import dayjs from "dayjs";

export interface TemplateVars {
  matricule: string;
  nom: string;
  prenom: string;
  sexe: string;
  sexe_code: string;
  date_naissance: string;
  date_naissance_iso: string;
  lieu_naissance: string;
  groupe_sanguin: string;
  telephone: string;
  age: string;
  grade_libelle: string;
  grade_libelle_upper: string;
  corps_libelle: string;
  service: string;
  statut: string;
  num_carte: string;
  date_emission: string;
  date_emission_iso: string;
  lieu_emission: string;
  photo_url: string;
}

const SEXE_LABEL: Record<string, string> = { M: "Masculin", F: "Féminin" };
const STATUT_LABEL: Record<string, string> = { ACTIF: "Actif", RETRAITE: "Retraité", SUSPENDU: "Suspendu" };

export function buildTemplateVars(
  agent: Agent,
  grade?: Grade,
  corps?: Corps,
  options?: { lieu_emission?: string }
): TemplateVars {
  const today = dayjs();
  const ageYears = agent.date_naissance ? today.diff(dayjs(agent.date_naissance), "year") : 0;
  return {
    matricule: agent.matricule ?? "",
    nom: agent.nom ?? "",
    prenom: agent.prenom ?? "",
    sexe: SEXE_LABEL[agent.sexe] ?? "",
    sexe_code: agent.sexe ?? "",
    date_naissance: formatDate(agent.date_naissance),
    date_naissance_iso: agent.date_naissance ?? "",
    lieu_naissance: agent.lieu_naissance ?? "",
    groupe_sanguin: agent.groupe_sanguin ?? "",
    telephone: agent.telephone ?? "",
    age: String(ageYears),
    grade_libelle: grade?.libelle ?? "",
    grade_libelle_upper: (grade?.libelle ?? "").toUpperCase(),
    corps_libelle: corps?.libelle ?? "",
    service: agent.service ?? "",
    statut: STATUT_LABEL[agent.statut] ?? "",
    num_carte: agent.num_carte ?? "",
    date_emission: today.format("DD/MM/YYYY"),
    date_emission_iso: today.format("YYYY-MM-DD"),
    lieu_emission: options?.lieu_emission ?? "Niamey",
    photo_url: agent.photo_path
      ? `${API_BASE}/api/photos/${encodeURIComponent(agent.matricule)}`
      : "",
  };
}

/**
 * Remplace les placeholders dans le HTML selon 3 syntaxes :
 *   1. {{var}}  (Mustache — recommandé)
 *   2. ${var}   (template literal)
 *   3. $var     (shell-style, seulement si suivi de non-alphanumérique ou fin)
 *
 * Les variables inconnues sont laissées telles quelles.
 */
export function substituteVariables(html: string, vars: Record<string, string>): string {
  let result = html;

  // 1. {{ var }} avec espaces optionnels
  result = result.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (match, name) => {
    return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match;
  });

  // 2. ${var}
  result = result.replace(/\$\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}/g, (match, name) => {
    return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match;
  });

  // 3. $var (sans accolades) — lookahead pour caractère non-alphanum ou fin
  result = result.replace(/\$([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match, name) => {
    return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match;
  });

  return result;
}

/** Convenience function : chaîne build + substitute. */
export function renderAgentTemplate(
  html: string,
  agent: Agent,
  grade?: Grade,
  corps?: Corps,
  options?: { lieu_emission?: string }
): string {
  const vars = buildTemplateVars(agent, grade, corps, options);
  return substituteVariables(html, vars as unknown as Record<string, string>);
}
```

### Step 2 : Créer `lib/card-pdf-generator.ts`

```ts
// lib/card-pdf-generator.ts
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

/**
 * Génère un PDF à partir du HTML d'une carte (peut contenir plusieurs <section class="page">).
 * Le HTML doit être déjà rendu (variables substituées). Les images doivent avoir des URL résolvables
 * — le caller s'assure que photo_url etc. pointent vers le backend axum.
 *
 * Format de page par défaut : 85 × 130 mm portrait (config du badge officiel).
 */
export async function generateCardPdf(
  htmlContent: string,
  options: { pageWidthMm?: number; pageHeightMm?: number } = {}
): Promise<Uint8Array> {
  const pageW = options.pageWidthMm ?? 85;
  const pageH = options.pageHeightMm ?? 130;

  // 1. Créer un iframe caché, écrire le HTML, attendre chargement
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "0";
  iframe.style.width = `${pageW}mm`;
  iframe.style.height = `${pageH * 5}mm`; // assez large pour plusieurs pages
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(htmlContent);
    doc.close();

    // Attendre que les images soient chargées
    await new Promise<void>((resolve) => {
      if (doc.readyState === "complete") return resolve();
      iframe.onload = () => resolve();
      setTimeout(resolve, 2000);
    });
    const imgs = Array.from(doc.querySelectorAll("img"));
    await Promise.all(imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        setTimeout(res, 3000);
      });
    }));
    // Attendre que les fontes soient prêtes
    if (doc.fonts && doc.fonts.ready) await doc.fonts.ready;

    // 2. Trouver les pages
    const pages = Array.from(doc.querySelectorAll<HTMLElement>("section.page"));
    if (pages.length === 0) {
      throw new Error("Aucune <section class=\"page\"> trouvée dans le template.");
    }

    // 3. Créer le PDF
    const pdf = new jsPDF({ unit: "mm", format: [pageW, pageH], orientation: pageH >= pageW ? "p" : "l" });

    for (let i = 0; i < pages.length; i++) {
      const el = pages[i];
      const canvas = await html2canvas(el, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
      });
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      if (i > 0) pdf.addPage([pageW, pageH], pageH >= pageW ? "p" : "l");
      pdf.addImage(imgData, "JPEG", 0, 0, pageW, pageH);
    }

    return pdf.output("arraybuffer") as unknown as Uint8Array;
  } finally {
    document.body.removeChild(iframe);
  }
}

/** Déclenche le téléchargement d'un fichier PDF côté navigateur. */
export function downloadPdf(bytes: Uint8Array | ArrayBuffer, filename: string): void {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
```

### Step 3 : Vérifier TS

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
pnpm tsc --noEmit 2>&1 | tail -10
```

### Step 4 : Commit

```bash
git add -A
git commit -m "feat(templates): add template engine (var substitution) and PDF generator"
```

---

## TASK 7 : Frontend — Page `/templates` (table + import + edit + delete + toggle par_defaut)

**Files:**
- Create: `app/templates/page.tsx`
- Create: `components/templates/templates-table.tsx`
- Create: `components/templates/template-import-modal.tsx`
- Create: `components/templates/template-edit-modal.tsx`
- Modify: `components/layout/app-sidebar.tsx` (ajouter entry "Templates")

### Step 1 : `components/templates/templates-table.tsx`

```tsx
"use client";
import { Table, Switch, ActionIcon, Group, Text, Menu, Button } from "@mantine/core";
import { IconPencil, IconTrash, IconDownload, IconChevronDown } from "@tabler/icons-react";
import type { Template } from "@/types/template";
import { templatesApi } from "@/lib/api/templates";
import { formatDate } from "@/lib/format";

interface Props {
  templates: Template[];
  onToggleDefault: (t: Template, next: boolean) => void;
  onEdit: (t: Template) => void;
  onDelete: (t: Template) => void;
}

export function TemplatesTable({ templates, onToggleDefault, onEdit, onDelete }: Props) {
  if (templates.length === 0) {
    return <Text c="dimmed" ta="center" py="xl">Aucun template. Cliquez sur « Importer un template » pour commencer.</Text>;
  }
  return (
    <Table striped highlightOnHover verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Nom</Table.Th>
          <Table.Th>Description</Table.Th>
          <Table.Th>Par défaut</Table.Th>
          <Table.Th>Importé le</Table.Th>
          <Table.Th style={{ width: 180, textAlign: "right" }}>Actions</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {templates.map((t) => (
          <Table.Tr key={t.id}>
            <Table.Td><Text fw={500} size="sm">{t.nom}</Text></Table.Td>
            <Table.Td><Text size="sm" c="dimmed">{t.description ?? "—"}</Text></Table.Td>
            <Table.Td><Switch checked={t.par_defaut} onChange={(e) => onToggleDefault(t, e.currentTarget.checked)} /></Table.Td>
            <Table.Td><Text size="xs" c="dimmed">{formatDate(t.created_at)}</Text></Table.Td>
            <Table.Td>
              <Group gap={4} justify="flex-end">
                <ActionIcon variant="subtle" onClick={() => onEdit(t)} aria-label="Modifier"><IconPencil size={14} /></ActionIcon>
                <Menu>
                  <Menu.Target>
                    <Button size="xs" variant="default" leftSection={<IconDownload size={14} />} rightSection={<IconChevronDown size={12} />}>
                      Exporter
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item component="a" href={templatesApi.exportHtmlUrl(t.id)} download>
                      .html (raw)
                    </Menu.Item>
                    <Menu.Item component="a" href={templatesApi.exportJsonUrl(t.id)} download>
                      .json (avec assets)
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
                <ActionIcon variant="subtle" color="red" onClick={() => onDelete(t)} aria-label="Supprimer"><IconTrash size={14} /></ActionIcon>
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
```

### Step 2 : `components/templates/template-import-modal.tsx`

```tsx
"use client";
import { useState } from "react";
import { Modal, Tabs, TextInput, FileInput, Textarea, Button, Group, Text } from "@mantine/core";
import { IconUpload, IconFileImport } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { useImportTemplateHtml, useImportTemplateJson } from "@/hooks/use-templates";

interface Props { opened: boolean; onClose: () => void; }

export function TemplateImportModal({ opened, onClose }: Props) {
  const [tab, setTab] = useState<string | null>("html");

  // HTML import state
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [htmlFile, setHtmlFile] = useState<File | null>(null);

  // JSON import state
  const [jsonFile, setJsonFile] = useState<File | null>(null);

  const importHtml = useImportTemplateHtml();
  const importJson = useImportTemplateJson();
  const busy = importHtml.isPending || importJson.isPending;

  const handleHtml = async () => {
    if (!nom.trim() || !htmlFile) {
      notifications.show({ color: "red", message: "Saisissez un nom et choisissez un fichier .html." });
      return;
    }
    try {
      await importHtml.mutateAsync({ nom: nom.trim(), file: htmlFile, description: description.trim() || undefined });
      notifications.show({ color: "green", message: "Template importé" });
      setNom(""); setDescription(""); setHtmlFile(null);
      onClose();
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const handleJson = async () => {
    if (!jsonFile) {
      notifications.show({ color: "red", message: "Choisissez un fichier .json." });
      return;
    }
    try {
      await importJson.mutateAsync(jsonFile);
      notifications.show({ color: "green", message: "Template + assets importés" });
      setJsonFile(null);
      onClose();
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Importer un template" size="md">
      <Tabs value={tab} onChange={setTab}>
        <Tabs.List>
          <Tabs.Tab value="html" leftSection={<IconFileImport size={14} />}>HTML (raw)</Tabs.Tab>
          <Tabs.Tab value="json" leftSection={<IconUpload size={14} />}>JSON (avec assets)</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="html" pt="md">
          <TextInput label="Nom" required value={nom} onChange={(e) => setNom(e.currentTarget.value)} mb="sm" />
          <Textarea label="Description (optionnel)" value={description} onChange={(e) => setDescription(e.currentTarget.value)} mb="sm" rows={2} />
          <FileInput label="Fichier .html" placeholder="Sélectionnez un fichier" accept=".html,.htm,text/html" value={htmlFile} onChange={setHtmlFile} required mb="md" />
          <Text size="xs" c="dimmed" mb="md">Les assets (images de fond) sont à téléverser séparément depuis la section Assets après l'import.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Annuler</Button>
            <Button onClick={handleHtml} loading={busy}>Importer HTML</Button>
          </Group>
        </Tabs.Panel>

        <Tabs.Panel value="json" pt="md">
          <FileInput label="Fichier .json" placeholder="Sélectionnez un pack JSON exporté" accept=".json,application/json" value={jsonFile} onChange={setJsonFile} required mb="md" />
          <Text size="xs" c="dimmed" mb="md">Le pack JSON contient le HTML + les assets base64. Un seul fichier portable.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Annuler</Button>
            <Button onClick={handleJson} loading={busy}>Importer JSON</Button>
          </Group>
        </Tabs.Panel>
      </Tabs>
    </Modal>
  );
}
```

### Step 3 : `components/templates/template-edit-modal.tsx`

```tsx
"use client";
import { useEffect, useState } from "react";
import { Modal, TextInput, Textarea, Button, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useUpdateTemplate } from "@/hooks/use-templates";
import type { Template } from "@/types/template";

interface Props { template: Template | null; opened: boolean; onClose: () => void; }

export function TemplateEditModal({ template, opened, onClose }: Props) {
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [html, setHtml] = useState("");
  const update = useUpdateTemplate();

  useEffect(() => {
    if (template) {
      setNom(template.nom);
      setDescription(template.description ?? "");
      setHtml(template.html);
    }
  }, [template]);

  const save = async () => {
    if (!template) return;
    try {
      await update.mutateAsync({ id: template.id, data: { nom: nom.trim(), description: description.trim() || null, html } });
      notifications.show({ color: "green", message: "Template enregistré" });
      onClose();
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Modifier le template" size="xl">
      <TextInput label="Nom" required value={nom} onChange={(e) => setNom(e.currentTarget.value)} mb="sm" />
      <Textarea label="Description" value={description} onChange={(e) => setDescription(e.currentTarget.value)} mb="sm" rows={2} />
      <Textarea label="HTML" value={html} onChange={(e) => setHtml(e.currentTarget.value)} mb="md" rows={20} styles={{ input: { fontFamily: "JetBrains Mono, monospace", fontSize: 12 } }} />
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>Annuler</Button>
        <Button onClick={save} loading={update.isPending}>Enregistrer</Button>
      </Group>
    </Modal>
  );
}
```

### Step 4 : `app/templates/page.tsx`

```tsx
"use client";
import { useState } from "react";
import { Button, Paper, Loader, Box, Text } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { useDisclosure } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { TemplatesTable } from "@/components/templates/templates-table";
import { TemplateImportModal } from "@/components/templates/template-import-modal";
import { TemplateEditModal } from "@/components/templates/template-edit-modal";
import { useTemplates, useUpdateTemplate, useDeleteTemplate } from "@/hooks/use-templates";
import type { Template } from "@/types/template";

export default function TemplatesPage() {
  const { data, isLoading } = useTemplates();
  const update = useUpdateTemplate();
  const del = useDeleteTemplate();

  const [importOpened, { open: openImport, close: closeImport }] = useDisclosure();
  const [editTarget, setEditTarget] = useState<Template | null>(null);

  const toggleDefault = async (t: Template, next: boolean) => {
    try {
      await update.mutateAsync({ id: t.id, data: { par_defaut: next } });
      notifications.show({ color: "green", message: next ? "Marqué par défaut" : "Retiré du défaut" });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const remove = (t: Template) => modals.openConfirmModal({
    title: `Supprimer ${t.nom} ?`,
    children: <Text size="sm">Cette action est irréversible. Les assets associés ne sont pas supprimés automatiquement.</Text>,
    labels: { confirm: "Supprimer", cancel: "Annuler" }, confirmProps: { color: "red" },
    onConfirm: async () => {
      try { await del.mutateAsync(t.id); notifications.show({ color: "green", message: "Supprimé" }); }
      catch (e) { notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" }); }
    },
  });

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Templates" }]}>
      <PageHeader
        title="Templates de cartes"
        description={`${data?.length ?? 0} template${(data?.length ?? 0) > 1 ? "s" : ""} importé${(data?.length ?? 0) > 1 ? "s" : ""}`}
        actions={<Button leftSection={<IconPlus size={14} />} onClick={openImport}>Importer un template</Button>}
      />

      <Paper withBorder radius="md" style={{ borderColor: "#e2e8f0", overflow: "hidden" }}>
        {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : (
          <TemplatesTable
            templates={data ?? []}
            onToggleDefault={toggleDefault}
            onEdit={setEditTarget}
            onDelete={remove}
          />
        )}
      </Paper>

      <TemplateImportModal opened={importOpened} onClose={closeImport} />
      <TemplateEditModal template={editTarget} opened={editTarget !== null} onClose={() => setEditTarget(null)} />
    </AppShell>
  );
}
```

### Step 5 : Ajouter l'entrée menu dans `components/layout/app-sidebar.tsx`

Dans la section "Référentiels", ajouter un item "Templates" entre Grades et Corps :

```ts
{ href: "/templates", label: "Templates", icon: IconFileText },
```

Et importer `IconFileText` depuis `@tabler/icons-react`.

### Step 6 : Vérifier TS

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
pnpm tsc --noEmit 2>&1 | tail -10
```

### Step 7 : Commit

```bash
git add -A
git commit -m "feat(ui): add /templates page with table, import/edit modals, par_defaut toggle"
```

---

## TASK 8 : Frontend — Section "Assets" sur la page templates

**Files:**
- Create: `components/templates/template-assets-section.tsx`
- Modify: `app/templates/page.tsx`

### Step 1 : `components/templates/template-assets-section.tsx`

```tsx
"use client";
import { Paper, Table, Text, Group, Button, ActionIcon, FileButton, Stack, Anchor } from "@mantine/core";
import { IconUpload, IconTrash, IconExternalLink } from "@tabler/icons-react";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useTemplateAssets, useUploadAsset, useDeleteAsset } from "@/hooks/use-templates";
import { templatesApi } from "@/lib/api/templates";

function humanSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function TemplateAssetsSection() {
  const { data, isLoading } = useTemplateAssets();
  const upload = useUploadAsset();
  const del = useDeleteAsset();

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    try {
      await upload.mutateAsync(file);
      notifications.show({ color: "green", message: "Asset téléversé" });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const remove = (filename: string) => modals.openConfirmModal({
    title: `Supprimer ${filename} ?`,
    children: <Text size="sm">Les templates qui référencent ce fichier ne pourront plus l'afficher.</Text>,
    labels: { confirm: "Supprimer", cancel: "Annuler" }, confirmProps: { color: "red" },
    onConfirm: async () => {
      try { await del.mutateAsync(filename); notifications.show({ color: "green", message: "Supprimé" }); }
      catch (e) { notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" }); }
    },
  });

  return (
    <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
      <Group justify="space-between" mb="sm">
        <Text fw={600}>Assets (images, fontes…)</Text>
        <FileButton onChange={handleUpload} accept="image/*,font/*,.woff,.woff2,.ttf">
          {(props) => <Button {...props} size="xs" leftSection={<IconUpload size={14} />} loading={upload.isPending}>Téléverser asset</Button>}
        </FileButton>
      </Group>

      {isLoading ? (
        <Text size="sm" c="dimmed">Chargement…</Text>
      ) : !data || data.length === 0 ? (
        <Text size="sm" c="dimmed" ta="center" py="md">Aucun asset. Téléversez les images de fond utilisées par vos templates.</Text>
      ) : (
        <Table fontSize="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Fichier</Table.Th>
              <Table.Th>Taille</Table.Th>
              <Table.Th style={{ width: 140, textAlign: "right" }}>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((a) => (
              <Table.Tr key={a.filename}>
                <Table.Td>
                  <Anchor href={templatesApi.assetUrl(a.filename)} target="_blank" rel="noopener noreferrer">
                    {a.filename} <IconExternalLink size={10} style={{ verticalAlign: "middle" }} />
                  </Anchor>
                </Table.Td>
                <Table.Td><Text size="sm" c="dimmed">{humanSize(a.size)}</Text></Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon variant="subtle" color="red" onClick={() => remove(a.filename)}><IconTrash size={14} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Paper>
  );
}
```

### Step 2 : Intégrer dans `app/templates/page.tsx`

Importer + ajouter sous le `<Paper>` principal :

```tsx
import { TemplateAssetsSection } from "@/components/templates/template-assets-section";
// ...
// Après le <Paper>...</Paper> principal, dans le <AppShell>:
<TemplateAssetsSection />
```

### Step 3 : Vérifier TS + commit

```bash
pnpm tsc --noEmit 2>&1 | tail -5
git add -A
git commit -m "feat(ui): add template assets section (upload/list/delete)"
```

---

## TASK 9 : Frontend — Intégration sur fiche agent ("Générer carte")

**Files:**
- Modify: `components/agents/agent-detail.tsx`

### Step 1 : Activer le bouton "Générer carte"

Repérer le bouton "Générer carte (à venir)" dans `components/agents/agent-detail.tsx`. Le remplacer par un bouton actif qui orchestre tout le flow :

```tsx
"use client";
import { Paper, Grid, Box, Text, Group, Button, Stack, Divider } from "@mantine/core";
import { IconPencil, IconId } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import type { Agent } from "@/types/agent";
import { useGrades } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import { useGenerateCard } from "@/hooks/use-agents";
import { templatesApi } from "@/lib/api/templates";
import { renderAgentTemplate } from "@/lib/template-engine";
import { generateCardPdf, downloadPdf } from "@/lib/card-pdf-generator";
import { StatusBadge } from "./status-badge";
import { PhotoUpload } from "./photo-upload";
import { formatDate, ageFromDate } from "@/lib/format";
import { notifications } from "@mantine/notifications";

export function AgentDetail({ agent }: { agent: Agent }) {
  const { data: grades } = useGrades();
  const { data: corps } = useCorps();
  const generate = useGenerateCard();
  const [busy, setBusy] = useState(false);

  const grade = grades?.find((g) => g.id === agent.grade_id);
  const corpsLib = grade?.corps_id ? corps?.find((c) => c.id === grade.corps_id) : undefined;

  const handleGenerateCard = async () => {
    setBusy(true);
    try {
      // 1. Assigner num_carte si pas déjà
      const updated = await generate.mutateAsync(agent.id);

      // 2. Charger le template par défaut
      let template;
      try {
        template = await templatesApi.getDefault();
      } catch {
        notifications.show({
          color: "red",
          title: "Aucun template",
          message: "Aucun template par défaut. Importez-en un dans /templates et marquez-le par défaut.",
        });
        return;
      }

      // 3. Rendre le HTML avec les variables
      const html = renderAgentTemplate(template.html, updated, grade, corpsLib);

      // 4. Générer le PDF
      const pdfBytes = await generateCardPdf(html);
      downloadPdf(pdfBytes, `carte-${updated.matricule}.pdf`);
      notifications.show({ color: "green", message: `Carte ${updated.num_carte} générée` });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper withBorder p="lg" radius="md" style={{ borderColor: "#e2e8f0" }}>
      <Grid gutter="xl">
        <Grid.Col span={3}>
          <PhotoUpload matricule={agent.matricule} initialPath={agent.photo_path} />
          <Box mt="md" ta="center"><StatusBadge statut={agent.statut} /></Box>
        </Grid.Col>
        <Grid.Col span={9}>
          <Group justify="space-between" mb="sm">
            <Box>
              <Text size="22px" fw={700} c="#0f172a" style={{ letterSpacing: "-0.02em" }}>
                {agent.nom} {agent.prenom}
              </Text>
              <Text size="sm" c="dimmed">
                Matricule {agent.matricule} — {grade?.libelle ?? "?"}
                {agent.num_carte ? ` — Carte ${agent.num_carte}` : ""}
              </Text>
            </Box>
            <Group gap="sm">
              <Button component={Link} href={`/agents/modifier?id=${agent.id}`} leftSection={<IconPencil size={14} />} variant="default">Modifier</Button>
              <Button leftSection={<IconId size={14} />} onClick={handleGenerateCard} loading={busy}>
                Générer carte
              </Button>
            </Group>
          </Group>
          <Divider my="md" />
          <Stack gap={6}>
            <Row label="Sexe" value={agent.sexe === "M" ? "Masculin" : "Féminin"} />
            <Row label="Date de naissance" value={`${formatDate(agent.date_naissance)} (${ageFromDate(agent.date_naissance)})`} />
            <Row label="Lieu de naissance" value={agent.lieu_naissance ?? "—"} />
            <Row label="Groupe sanguin" value={agent.groupe_sanguin ?? "—"} />
            <Row label="Grade" value={`${grade?.libelle ?? "?"}${corpsLib ? ` (${corpsLib.libelle})` : ""}`} />
            <Row label="Service" value={agent.service ?? "—"} />
            <Row label="Téléphone" value={agent.telephone ?? "—"} />
            <Row label="N° carte" value={agent.num_carte ?? "— (générer la carte pour assigner)"} />
            <Row label="Enregistré le" value={formatDate(agent.created_at)} />
          </Stack>
        </Grid.Col>
      </Grid>
    </Paper>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Group gap="sm" py={6} style={{ borderBottom: "1px solid #f1f5f9" }}>
      <Text size="xs" c="dimmed" fw={600} w={140}>{label}</Text>
      <Text size="sm">{value}</Text>
    </Group>
  );
}
```

### Step 2 : Vérifier TS

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
pnpm tsc --noEmit 2>&1 | tail -10
```

### Step 3 : Commit

```bash
git add -A
git commit -m "feat(cards): wire 'Générer carte' button on agent detail (full PDF flow)"
```

---

## TASK 10 : Vérification manuelle de bout en bout

**Files:** aucun (vérification uniquement)

- [ ] **Step 1 : Démarrer l'app**

```bash
cd /Users/hgadjan/Documents/apps/TauriProjects/PoliceApp
pnpm tauri dev
```

- [ ] **Step 2 : Préparer un template HTML minimal**

Sur le bureau, créer un fichier `test-template.html` :
```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { size: 85mm 130mm; margin: 0; }
    body { margin: 0; font-family: Times, serif; }
    .page { width: 85mm; height: 130mm; padding: 8mm; box-sizing: border-box; background: #f5e6bd; page-break-after: always; position: relative; }
    .page:last-child { page-break-after: auto; }
    h1 { font-size: 14pt; text-align: center; margin: 0; }
    .grade-box { background: red; color: white; padding: 4pt 8pt; font-size: 18pt; text-align: center; margin: 6mm 0; }
    p { font-size: 10pt; margin: 2mm 0; }
    .photo { width: 28mm; height: 36mm; object-fit: cover; position: absolute; right: 6mm; bottom: 6mm; border: 1px solid #333; }
  </style>
</head>
<body>
  <section class="page">
    <h1>RÉPUBLIQUE DU NIGER<br/>POLICE NATIONALE</h1>
    <div class="grade-box">{{grade_libelle_upper}}</div>
    <p>Les autorités sont invitées à laisser passer le titulaire.</p>
    <img class="photo" src="{{photo_url}}" alt="photo"/>
  </section>

  <section class="page">
    <h1>CARTE D'IDENTITÉ PROFESSIONNELLE</h1>
    <p style="text-align:center; font-weight:bold;">N° {{num_carte}}</p>
    <p>Matricule : {{matricule}}</p>
    <p>Nom : {{nom}}</p>
    <p>Prénom : {{prenom}}</p>
    <p>Date de naissance : {{date_naissance}}</p>
    <p>Lieu de naissance : {{lieu_naissance}}</p>
    <p>Groupe sanguin : {{groupe_sanguin}}</p>
    <p>Téléphone : {{telephone}}</p>
    <p style="margin-top:16mm;">{{lieu_emission}}, le {{date_emission}}</p>
  </section>
</body>
</html>
```

- [ ] **Step 3 : Importer le template**

Naviguer dans `/templates`, cliquer "Importer un template" → onglet HTML → nom "Test", description "Template de test", fichier = `test-template.html`. Vérifier qu'il apparaît dans le tableau. Activer le toggle "Par défaut".

- [ ] **Step 4 : (Optionnel) Téléverser un asset image**

Section Assets → "Téléverser asset" → une image JPEG. Vérifier qu'elle apparaît et que le lien permet de l'ouvrir.

- [ ] **Step 5 : Créer un agent test (si pas déjà)**

`/agents/nouveau` → remplir matricule, nom, prénom, date de naissance, sexe, grade. Optionnellement uploader une photo.

- [ ] **Step 6 : Générer la carte**

Sur la fiche de l'agent : cliquer "Générer carte".
- Notification verte "Carte NE-POL-2026XXXX générée"
- Le PDF est téléchargé dans `~/Downloads/carte-{matricule}.pdf`
- Ouvrir le PDF : 2 pages, variables substituées, photo affichée si présente

- [ ] **Step 7 : Réimprimer**

Re-cliquer "Générer carte". Vérifier que le `num_carte` reste le MÊME (idempotent).

- [ ] **Step 8 : Test export/import JSON**

Sur `/templates`, cliquer "Exporter" → ".json" sur le template Test → téléchargement.
Supprimer le template depuis le tableau. Le recréer via "Importer un template" → onglet JSON → sélectionner le .json téléchargé. Vérifier qu'il revient avec ses propriétés.

- [ ] **Step 9 : Test "pas de template par défaut"**

Désactiver le toggle "Par défaut". Sur la fiche d'un agent, cliquer "Générer carte". Notification rouge "Aucun template par défaut".

- [ ] **Step 10 : Non-régression**

Naviguer entre toutes les autres pages — Dashboard, Agents, Grades, Corps, Paramètres. Tout doit fonctionner comme avant.

---

## Récapitulatif des commits attendus

```
feat(db): add template table and num_carte column on agent
feat(api): add templates CRUD with par_defaut swap (7 tests)
feat(api): add template import/export (HTML + JSON) and asset management (9 tests)
feat(api): add generate-card endpoint with idempotent num_carte assignment (3 tests)
feat(templates): add types, services, and hooks for templates + generate-card
feat(templates): add template engine (var substitution) and PDF generator
feat(ui): add /templates page with table, import/edit modals, par_defaut toggle
feat(ui): add template assets section (upload/list/delete)
feat(cards): wire 'Générer carte' button on agent detail (full PDF flow)
```

**9 commits, 12 nouveaux tests backend** (cumulé : 26 tests).
