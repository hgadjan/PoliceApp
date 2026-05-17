use crate::error::{AppError, AppResult};
use crate::models::grade::{Grade, GradeInput};
use crate::server::AppState;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::Json;
use std::sync::Arc;

pub async fn list(State(s): State<Arc<AppState>>) -> AppResult<Json<Vec<Grade>>> {
    let items = sqlx::query_as::<_, Grade>("SELECT * FROM grade ORDER BY ordre, libelle")
        .fetch_all(&s.pool)
        .await?;
    Ok(Json(items))
}

pub async fn create(
    State(s): State<Arc<AppState>>,
    Json(input): Json<GradeInput>,
) -> AppResult<(StatusCode, Json<Grade>)> {
    let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM grade WHERE libelle = ?1")
        .bind(&input.libelle)
        .fetch_optional(&s.pool)
        .await?;
    if exists.is_some() {
        return Err(AppError::Conflict(format!(
            "grade '{}' déjà existant",
            input.libelle
        )));
    }
    let id: (i64,) = sqlx::query_as(
        "INSERT INTO grade (libelle, corps_id, ordre) VALUES (?1, ?2, ?3) RETURNING id",
    )
    .bind(&input.libelle)
    .bind(input.corps_id)
    .bind(input.ordre)
    .fetch_one(&s.pool)
    .await?;
    let g: Grade = sqlx::query_as("SELECT * FROM grade WHERE id = ?1")
        .bind(id.0)
        .fetch_one(&s.pool)
        .await?;
    Ok((StatusCode::CREATED, Json(g)))
}

pub async fn patch(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
    Json(input): Json<GradeInput>,
) -> AppResult<Json<Grade>> {
    let _: (i64,) = sqlx::query_as("SELECT id FROM grade WHERE id = ?1")
        .bind(id)
        .fetch_optional(&s.pool)
        .await?
        .ok_or(AppError::NotFound)?;
    sqlx::query("UPDATE grade SET libelle = ?1, corps_id = ?2, ordre = ?3 WHERE id = ?4")
        .bind(&input.libelle)
        .bind(input.corps_id)
        .bind(input.ordre)
        .bind(id)
        .execute(&s.pool)
        .await?;
    let g: Grade = sqlx::query_as("SELECT * FROM grade WHERE id = ?1")
        .bind(id)
        .fetch_one(&s.pool)
        .await?;
    Ok(Json(g))
}

pub async fn delete_(State(s): State<Arc<AppState>>, Path(id): Path<i64>) -> AppResult<StatusCode> {
    match sqlx::query("DELETE FROM grade WHERE id = ?1")
        .bind(id)
        .execute(&s.pool)
        .await
    {
        Ok(r) if r.rows_affected() == 0 => Err(AppError::NotFound),
        Ok(_) => Ok(StatusCode::NO_CONTENT),
        Err(sqlx::Error::Database(e)) if e.message().contains("FOREIGN KEY") => Err(
            AppError::Conflict("Grade utilisé par au moins un agent — impossible à supprimer".into()),
        ),
        Err(e) => Err(AppError::Database(e)),
    }
}
