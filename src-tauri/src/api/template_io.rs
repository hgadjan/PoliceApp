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

const SELECT_FULL: &str = "SELECT id, nom, description, html, json, par_defaut, created_at, updated_at FROM template";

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
    let t: Template = sqlx::query_as::<_, Template>(&format!("{} WHERE id = ?1", SELECT_FULL))
        .bind(id.0).fetch_one(&s.pool).await?;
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

    let dir = templates_assets_dir().map_err(AppError::Internal)?;
    for asset in &payload.assets {
        let data = B64.decode(&asset.data_base64)
            .map_err(|e| AppError::BadRequest(format!("Asset '{}' base64 invalide : {}", asset.filename, e)))?;
        let safe_name = std::path::Path::new(&asset.filename)
            .file_name().ok_or_else(|| AppError::BadRequest(format!("filename '{}' invalide", asset.filename)))?
            .to_string_lossy().to_string();
        std::fs::write(dir.join(&safe_name), &data)?;
    }

    let id: (i64,) = sqlx::query_as("INSERT INTO template (nom, description, html, par_defaut) VALUES (?1, ?2, ?3, 0) RETURNING id")
        .bind(&payload.nom).bind(&payload.description).bind(&payload.html).fetch_one(&s.pool).await?;
    let t: Template = sqlx::query_as::<_, Template>(&format!("{} WHERE id = ?1", SELECT_FULL))
        .bind(id.0).fetch_one(&s.pool).await?;
    Ok((StatusCode::CREATED, Json(t)))
}

pub async fn export_html(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    let t: Template = sqlx::query_as::<_, Template>(&format!("{} WHERE id = ?1", SELECT_FULL))
        .bind(id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;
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
    let t: Template = sqlx::query_as::<_, Template>(&format!("{} WHERE id = ?1", SELECT_FULL))
        .bind(id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;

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
