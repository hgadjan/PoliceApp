use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Agent {
    pub id: i64,
    pub matricule: String,
    pub nom: String,
    pub prenom: String,
    pub date_naissance: String,
    pub lieu_naissance: Option<String>,
    pub sexe: String,
    pub groupe_sanguin: Option<String>,
    pub grade_id: i64,
    pub service: Option<String>,
    pub telephone: Option<String>,
    pub photo_path: Option<String>,
    pub statut: String,
    pub num_carte: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
pub struct AgentInput {
    pub matricule: String,
    pub nom: String,
    pub prenom: String,
    pub date_naissance: String,
    pub lieu_naissance: Option<String>,
    pub sexe: String,
    pub groupe_sanguin: Option<String>,
    pub grade_id: i64,
    pub service: Option<String>,
    pub telephone: Option<String>,
    pub statut: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AgentPatch {
    pub matricule: Option<String>,
    pub nom: Option<String>,
    pub prenom: Option<String>,
    pub date_naissance: Option<String>,
    pub lieu_naissance: Option<String>,
    pub sexe: Option<String>,
    pub groupe_sanguin: Option<String>,
    pub grade_id: Option<i64>,
    pub service: Option<String>,
    pub telephone: Option<String>,
    pub statut: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct PaginatedAgents {
    pub items: Vec<Agent>,
    pub total: i64,
    pub page: i64,
    pub page_size: i64,
}
