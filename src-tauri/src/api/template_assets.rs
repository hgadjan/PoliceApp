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
