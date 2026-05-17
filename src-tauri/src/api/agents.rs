use crate::error::{AppError, AppResult};
use crate::models::agent::{Agent, AgentInput, AgentPatch, PaginatedAgents};
use crate::server::AppState;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::Json;
use serde::Deserialize;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct ListQuery {
    pub search: Option<String>,
    pub grade: Option<i64>,
    pub statut: Option<String>,
    #[serde(default = "default_page")]
    pub page: i64,
    #[serde(default = "default_page_size")]
    pub page_size: i64,
}
fn default_page() -> i64 { 1 }
fn default_page_size() -> i64 { 50 }

pub async fn list(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ListQuery>,
) -> AppResult<Json<PaginatedAgents>> {
    let offset = (q.page - 1).max(0) * q.page_size;
    let search_pat = q.search.as_ref().map(|s| format!("%{}%", s));
    let grade = q.grade;
    let statut = q.statut.as_ref();

    let items: Vec<Agent> = sqlx::query_as::<_, Agent>(
        r#"SELECT * FROM agent
           WHERE (?1 IS NULL OR matricule LIKE ?1 OR nom LIKE ?1 OR prenom LIKE ?1 OR COALESCE(telephone,'') LIKE ?1)
             AND (?2 IS NULL OR grade_id = ?2)
             AND (?3 IS NULL OR statut = ?3)
           ORDER BY nom, prenom
           LIMIT ?4 OFFSET ?5"#
    )
    .bind(&search_pat)
    .bind(grade)
    .bind(statut)
    .bind(q.page_size)
    .bind(offset)
    .fetch_all(&state.pool)
    .await?;

    let total: (i64,) = sqlx::query_as(
        r#"SELECT COUNT(*) FROM agent
           WHERE (?1 IS NULL OR matricule LIKE ?1 OR nom LIKE ?1 OR prenom LIKE ?1 OR COALESCE(telephone,'') LIKE ?1)
             AND (?2 IS NULL OR grade_id = ?2)
             AND (?3 IS NULL OR statut = ?3)"#
    )
    .bind(&search_pat)
    .bind(grade)
    .bind(statut)
    .fetch_one(&state.pool)
    .await?;

    Ok(Json(PaginatedAgents { items, total: total.0, page: q.page, page_size: q.page_size }))
}

pub async fn get_one(
    State(state): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> AppResult<Json<Agent>> {
    let agent: Agent = sqlx::query_as::<_, Agent>("SELECT * FROM agent WHERE id = ?1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(agent))
}

pub async fn get_by_matricule(
    State(state): State<Arc<AppState>>,
    Path(matricule): Path<String>,
) -> AppResult<Json<Agent>> {
    let agent: Agent = sqlx::query_as::<_, Agent>("SELECT * FROM agent WHERE matricule = ?1")
        .bind(matricule)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(agent))
}

pub async fn create(
    State(state): State<Arc<AppState>>,
    Json(input): Json<AgentInput>,
) -> AppResult<(StatusCode, Json<Agent>)> {
    let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM agent WHERE matricule = ?1")
        .bind(&input.matricule)
        .fetch_optional(&state.pool)
        .await?;
    if exists.is_some() {
        return Err(AppError::Conflict(format!("matricule '{}' déjà utilisé", input.matricule)));
    }

    let id: (i64,) = sqlx::query_as(
        r#"INSERT INTO agent
           (matricule, nom, prenom, date_naissance, lieu_naissance, sexe, groupe_sanguin,
            grade_id, service, telephone, statut)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, COALESCE(?11, 'ACTIF'))
           RETURNING id"#
    )
    .bind(&input.matricule)
    .bind(&input.nom)
    .bind(&input.prenom)
    .bind(&input.date_naissance)
    .bind(&input.lieu_naissance)
    .bind(&input.sexe)
    .bind(&input.groupe_sanguin)
    .bind(input.grade_id)
    .bind(&input.service)
    .bind(&input.telephone)
    .bind(&input.statut)
    .fetch_one(&state.pool)
    .await?;

    let agent: Agent = sqlx::query_as("SELECT * FROM agent WHERE id = ?1")
        .bind(id.0)
        .fetch_one(&state.pool)
        .await?;
    Ok((StatusCode::CREATED, Json(agent)))
}

pub async fn patch(
    State(state): State<Arc<AppState>>,
    Path(id): Path<i64>,
    Json(input): Json<AgentPatch>,
) -> AppResult<Json<Agent>> {
    let _: (i64,) = sqlx::query_as("SELECT id FROM agent WHERE id = ?1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::NotFound)?;

    sqlx::query(
        r#"UPDATE agent SET
            matricule = COALESCE(?1, matricule),
            nom = COALESCE(?2, nom),
            prenom = COALESCE(?3, prenom),
            date_naissance = COALESCE(?4, date_naissance),
            lieu_naissance = COALESCE(?5, lieu_naissance),
            sexe = COALESCE(?6, sexe),
            groupe_sanguin = COALESCE(?7, groupe_sanguin),
            grade_id = COALESCE(?8, grade_id),
            service = COALESCE(?9, service),
            telephone = COALESCE(?10, telephone),
            statut = COALESCE(?11, statut)
           WHERE id = ?12"#
    )
    .bind(&input.matricule)
    .bind(&input.nom)
    .bind(&input.prenom)
    .bind(&input.date_naissance)
    .bind(&input.lieu_naissance)
    .bind(&input.sexe)
    .bind(&input.groupe_sanguin)
    .bind(input.grade_id)
    .bind(&input.service)
    .bind(&input.telephone)
    .bind(&input.statut)
    .bind(id)
    .execute(&state.pool)
    .await?;

    let agent: Agent = sqlx::query_as("SELECT * FROM agent WHERE id = ?1")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    Ok(Json(agent))
}

pub async fn delete_(
    State(state): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> AppResult<StatusCode> {
    let result = sqlx::query("DELETE FROM agent WHERE id = ?1")
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}
