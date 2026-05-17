use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Corps {
    pub id: i64,
    pub libelle: String,
    pub ordre: i64,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct CorpsInput {
    pub libelle: String,
    #[serde(default)]
    pub ordre: i64,
}
