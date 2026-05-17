use crate::db::photos_dir;
use crate::error::{AppError, AppResult};
use crate::server::AppState;
use axum::body::Body;
use axum::extract::{Multipart, Path, State};
use axum::http::{header, StatusCode};
use axum::response::Response;
use serde_json::json;
use std::sync::Arc;

pub async fn upload(
    State(s): State<Arc<AppState>>,
    Path(matricule): Path<String>,
    mut multipart: Multipart,
) -> AppResult<axum::Json<serde_json::Value>> {
    let agent: Option<(i64,)> = sqlx::query_as("SELECT id FROM agent WHERE matricule = ?1")
        .bind(&matricule)
        .fetch_optional(&s.pool)
        .await?;
    let agent_id = agent.ok_or(AppError::NotFound)?.0;

    let mut saved_path: Option<String> = None;
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(e.to_string()))?
    {
        if field.name() == Some("file") {
            let filename = field.file_name().unwrap_or("upload").to_string();
            let ext = filename.rsplit('.').next().unwrap_or("jpg").to_lowercase();
            if !["jpg", "jpeg", "png", "webp"].contains(&ext.as_str()) {
                return Err(AppError::BadRequest(format!(
                    "Extension '{}' non supportée (jpg, png, webp)",
                    ext
                )));
            }
            let bytes = field
                .bytes()
                .await
                .map_err(|e| AppError::BadRequest(e.to_string()))?;
            let dir = photos_dir().map_err(AppError::Internal)?;
            let rel = format!("{}.{}", matricule, ext);
            let full = dir.join(&rel);
            std::fs::write(&full, &bytes)?;
            saved_path = Some(rel);
            break;
        }
    }

    let path =
        saved_path.ok_or_else(|| AppError::BadRequest("Champ 'file' manquant".into()))?;
    sqlx::query("UPDATE agent SET photo_path = ?1 WHERE id = ?2")
        .bind(&path)
        .bind(agent_id)
        .execute(&s.pool)
        .await?;

    Ok(axum::Json(json!({"photo_path": path})))
}

pub async fn serve(
    State(s): State<Arc<AppState>>,
    Path(matricule): Path<String>,
) -> AppResult<Response> {
    let agent: Option<(Option<String>,)> =
        sqlx::query_as("SELECT photo_path FROM agent WHERE matricule = ?1")
            .bind(&matricule)
            .fetch_optional(&s.pool)
            .await?;
    let photo_path = agent
        .ok_or(AppError::NotFound)?
        .0
        .ok_or(AppError::NotFound)?;

    let dir = photos_dir().map_err(AppError::Internal)?;
    let full = dir.join(&photo_path);
    let bytes = std::fs::read(&full).map_err(|_| AppError::NotFound)?;
    let ext = photo_path.rsplit('.').next().unwrap_or("jpg").to_lowercase();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "webp" => "image/webp",
        _ => "image/jpeg",
    };
    Ok(Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, mime)
        .body(Body::from(bytes))
        .unwrap())
}
