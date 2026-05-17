use crate::error::{AppError, AppResult};
use crate::models::corps::{Corps, CorpsInput};
use crate::server::AppState;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::Json;
use std::sync::Arc;

pub async fn list(State(s): State<Arc<AppState>>) -> AppResult<Json<Vec<Corps>>> {
    let items = sqlx::query_as::<_, Corps>("SELECT * FROM corps ORDER BY ordre, libelle")
        .fetch_all(&s.pool)
        .await?;
    Ok(Json(items))
}

pub async fn create(
    State(s): State<Arc<AppState>>,
    Json(input): Json<CorpsInput>,
) -> AppResult<(StatusCode, Json<Corps>)> {
    let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM corps WHERE libelle = ?1")
        .bind(&input.libelle)
        .fetch_optional(&s.pool)
        .await?;
    if exists.is_some() {
        return Err(AppError::Conflict(format!(
            "corps '{}' déjà existant",
            input.libelle
        )));
    }
    let id: (i64,) =
        sqlx::query_as("INSERT INTO corps (libelle, ordre) VALUES (?1, ?2) RETURNING id")
            .bind(&input.libelle)
            .bind(input.ordre)
            .fetch_one(&s.pool)
            .await?;
    let c: Corps = sqlx::query_as("SELECT * FROM corps WHERE id = ?1")
        .bind(id.0)
        .fetch_one(&s.pool)
        .await?;
    Ok((StatusCode::CREATED, Json(c)))
}

pub async fn patch(
    State(s): State<Arc<AppState>>,
    Path(id): Path<i64>,
    Json(input): Json<CorpsInput>,
) -> AppResult<Json<Corps>> {
    let _: (i64,) = sqlx::query_as("SELECT id FROM corps WHERE id = ?1")
        .bind(id)
        .fetch_optional(&s.pool)
        .await?
        .ok_or(AppError::NotFound)?;
    sqlx::query("UPDATE corps SET libelle = ?1, ordre = ?2 WHERE id = ?3")
        .bind(&input.libelle)
        .bind(input.ordre)
        .bind(id)
        .execute(&s.pool)
        .await?;
    let c: Corps = sqlx::query_as("SELECT * FROM corps WHERE id = ?1")
        .bind(id)
        .fetch_one(&s.pool)
        .await?;
    Ok(Json(c))
}

pub async fn delete_(State(s): State<Arc<AppState>>, Path(id): Path<i64>) -> AppResult<StatusCode> {
    match sqlx::query("DELETE FROM corps WHERE id = ?1")
        .bind(id)
        .execute(&s.pool)
        .await
    {
        Ok(r) if r.rows_affected() == 0 => Err(AppError::NotFound),
        Ok(_) => Ok(StatusCode::NO_CONTENT),
        Err(sqlx::Error::Database(e)) if e.message().contains("FOREIGN KEY") => Err(
            AppError::Conflict(
                "Corps utilisé par au moins un grade — impossible à supprimer".into(),
            ),
        ),
        Err(e) => Err(AppError::Database(e)),
    }
}
