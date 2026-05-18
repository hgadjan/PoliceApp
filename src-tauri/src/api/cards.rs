use crate::error::{AppError, AppResult};
use crate::models::agent::Agent;
use crate::server::AppState;
use axum::extract::{Path, State};
use axum::Json;
use std::sync::Arc;

pub async fn generate_card(
    State(s): State<Arc<AppState>>,
    Path(agent_id): Path<i64>,
) -> AppResult<Json<Agent>> {
    let agent: Agent = sqlx::query_as::<_, Agent>("SELECT * FROM agent WHERE id = ?1")
        .bind(agent_id).fetch_optional(&s.pool).await?.ok_or(AppError::NotFound)?;

    if agent.num_carte.is_some() {
        return Ok(Json(agent));
    }

    let year: String = chrono::Utc::now().format("%Y").to_string();
    let prefix = format!("NE-POL-{}", year);

    let max_seq: (Option<i64>,) = sqlx::query_as(
        "SELECT MAX(CAST(SUBSTR(num_carte, ?2) AS INTEGER)) FROM agent WHERE num_carte LIKE ?1 || '%'"
    )
    .bind(&prefix)
    .bind((prefix.len() + 1) as i64)
    .fetch_one(&s.pool).await?;

    let next = max_seq.0.unwrap_or(0) + 1;
    let num_carte = format!("{}{:04}", prefix, next);

    sqlx::query("UPDATE agent SET num_carte = ?1 WHERE id = ?2")
        .bind(&num_carte).bind(agent_id).execute(&s.pool).await?;

    let updated: Agent = sqlx::query_as::<_, Agent>("SELECT * FROM agent WHERE id = ?1")
        .bind(agent_id).fetch_one(&s.pool).await?;
    Ok(Json(updated))
}
