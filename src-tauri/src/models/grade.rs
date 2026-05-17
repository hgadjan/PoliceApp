use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Grade {
    pub id: i64,
    pub libelle: String,
    pub corps_id: Option<i64>,
    pub ordre: i64,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct GradeInput {
    pub libelle: String,
    pub corps_id: Option<i64>,
    #[serde(default)]
    pub ordre: i64,
}
