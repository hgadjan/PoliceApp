use crate::error::{AppError, AppResult};
use crate::models::template::{Template, TemplateInput, TemplatePatch};
use crate::server::AppState;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::Json;
use std::sync::Arc;

const SELECT_FULL: &str = "SELECT id, nom, description, html, json, par_defaut, created_at, updated_at FROM template";

pub async fn list(State(s): State<Arc<AppState>>) -> AppResult<Json<Vec<Template>>> {
    let items = sqlx::query_as::<_, Template>(&format!("{} ORDER BY nom", SELECT_FULL))
        .fetch_all(&s.pool)
        .await?;
    Ok(Json(items))
}

pub async fn get_one(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> AppResult<Json<Template>> {
    let t: Template = sqlx::query_as::<_, Template>(&format!("{} WHERE id = ?1", SELECT_FULL))
        .bind(id)
        .fetch_optional(&s.pool)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(t))
}

pub async fn get_default(State(s): State<Arc<AppState>>) -> AppResult<Json<Template>> {
    let t: Template =
        sqlx::query_as::<_, Template>(&format!("{} WHERE par_defaut = 1", SELECT_FULL))
            .fetch_optional(&s.pool)
            .await?
            .ok_or(AppError::NotFound)?;
    Ok(Json(t))
}

pub async fn create(
    State(s): State<Arc<AppState>>,
    Json(input): Json<TemplateInput>,
) -> AppResult<(StatusCode, Json<Template>)> {
    let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM template WHERE nom = ?1")
        .bind(&input.nom)
        .fetch_optional(&s.pool)
        .await?;
    if exists.is_some() {
        return Err(AppError::Conflict(format!(
            "template '{}' déjà existant",
            input.nom
        )));
    }
    let mut tx = s.pool.begin().await?;
    if input.par_defaut {
        sqlx::query("UPDATE template SET par_defaut = 0 WHERE par_defaut = 1")
            .execute(&mut *tx)
            .await?;
    }
    let id: (i64,) = sqlx::query_as(
        "INSERT INTO template (nom, description, html, json, par_defaut) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id",
    )
    .bind(&input.nom)
    .bind(&input.description)
    .bind(&input.html)
    .bind(&input.json)
    .bind(input.par_defaut as i64)
    .fetch_one(&mut *tx)
    .await?;
    tx.commit().await?;
    let t: Template = sqlx::query_as::<_, Template>(&format!("{} WHERE id = ?1", SELECT_FULL))
        .bind(id.0)
        .fetch_one(&s.pool)
        .await?;
    Ok((StatusCode::CREATED, Json(t)))
}

pub async fn patch(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
    Json(input): Json<TemplatePatch>,
) -> AppResult<Json<Template>> {
    let _: (i64,) = sqlx::query_as("SELECT id FROM template WHERE id = ?1")
        .bind(id)
        .fetch_optional(&s.pool)
        .await?
        .ok_or(AppError::NotFound)?;
    let mut tx = s.pool.begin().await?;
    if let Some(true) = input.par_defaut {
        sqlx::query("UPDATE template SET par_defaut = 0 WHERE par_defaut = 1 AND id != ?1")
            .bind(id)
            .execute(&mut *tx)
            .await?;
    }
    sqlx::query(
        "UPDATE template SET
            nom = COALESCE(?1, nom),
            description = COALESCE(?2, description),
            html = COALESCE(?3, html),
            json = COALESCE(?4, json),
            par_defaut = COALESCE(?5, par_defaut)
        WHERE id = ?6",
    )
    .bind(&input.nom)
    .bind(&input.description)
    .bind(&input.html)
    .bind(&input.json)
    .bind(input.par_defaut.map(|b| b as i64))
    .bind(id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    let t: Template = sqlx::query_as::<_, Template>(&format!("{} WHERE id = ?1", SELECT_FULL))
        .bind(id)
        .fetch_one(&s.pool)
        .await?;
    Ok(Json(t))
}

pub async fn delete_(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let existing: Option<(bool,)> =
        sqlx::query_as("SELECT par_defaut FROM template WHERE id = ?1")
            .bind(id)
            .fetch_optional(&s.pool)
            .await?;
    let is_default = existing.ok_or(AppError::NotFound)?.0;
    if is_default {
        let total: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM template")
            .fetch_one(&s.pool)
            .await?;
        if total.0 == 1 {
            return Err(AppError::Conflict(
                "Impossible de supprimer le seul template existant marqué par défaut".into(),
            ));
        }
    }
    sqlx::query("DELETE FROM template WHERE id = ?1")
        .bind(id)
        .execute(&s.pool)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
