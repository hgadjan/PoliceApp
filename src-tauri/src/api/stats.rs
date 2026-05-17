use crate::error::AppResult;
use crate::server::AppState;
use axum::extract::State;
use axum::Json;
use serde::Serialize;
use std::sync::Arc;

#[derive(Serialize)]
pub struct Stats {
    pub total: i64,
    pub actifs: i64,
    pub retraites: i64,
    pub suspendus: i64,
    pub par_grade: Vec<GradeCount>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct GradeCount {
    pub grade_id: i64,
    pub libelle: String,
    pub count: i64,
}

pub async fn stats(State(s): State<Arc<AppState>>) -> AppResult<Json<Stats>> {
    let total: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM agent")
        .fetch_one(&s.pool)
        .await?;
    let actifs: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM agent WHERE statut = 'ACTIF'")
            .fetch_one(&s.pool)
            .await?;
    let retraites: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM agent WHERE statut = 'RETRAITE'")
            .fetch_one(&s.pool)
            .await?;
    let suspendus: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM agent WHERE statut = 'SUSPENDU'")
            .fetch_one(&s.pool)
            .await?;

    let par_grade: Vec<GradeCount> = sqlx::query_as(
        "SELECT g.id as grade_id, g.libelle, COUNT(a.id) as count
         FROM grade g LEFT JOIN agent a ON a.grade_id = g.id
         GROUP BY g.id, g.libelle ORDER BY g.ordre",
    )
    .fetch_all(&s.pool)
    .await?;

    Ok(Json(Stats {
        total: total.0,
        actifs: actifs.0,
        retraites: retraites.0,
        suspendus: suspendus.0,
        par_grade,
    }))
}
