use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Template {
    pub id: i64,
    pub nom: String,
    pub description: Option<String>,
    pub html: String,
    pub json: Option<String>,
    pub par_defaut: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
pub struct TemplateInput {
    pub nom: String,
    pub description: Option<String>,
    pub html: String,
    pub json: Option<String>,
    #[serde(default)]
    pub par_defaut: bool,
}

#[derive(Debug, Deserialize)]
pub struct TemplatePatch {
    pub nom: Option<String>,
    pub description: Option<String>,
    pub html: Option<String>,
    pub json: Option<String>,
    pub par_defaut: Option<bool>,
}
