use axum::{routing::get, Json, Router};
use axum::routing::patch as axum_patch;
use serde_json::json;
use sqlx::SqlitePool;
use std::sync::Arc;
use tower_http::cors::{Any, CorsLayer};
use crate::api;

#[derive(Clone)]
pub struct AppState {
    pub pool: SqlitePool,
}

pub fn build_router(state: AppState) -> Router {
    let state = Arc::new(state);

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    Router::new()
        .route("/api/health", get(health))
        .route("/api/agents", get(api::agents::list).post(api::agents::create))
        .route("/api/agents/:id", get(api::agents::get_one).patch(api::agents::patch).delete(api::agents::delete_))
        .route("/api/agents/by-matricule/:matricule", get(api::agents::get_by_matricule))
        .route("/api/grades", get(api::grades::list).post(api::grades::create))
        .route("/api/grades/:id", axum_patch(api::grades::patch).delete(api::grades::delete_))
        .route("/api/corps", get(api::corps::list).post(api::corps::create))
        .route("/api/corps/:id", axum_patch(api::corps::patch).delete(api::corps::delete_))
        .route("/api/photos/:matricule", get(api::photos::serve).post(api::photos::upload))
        .route("/api/stats", get(api::stats::stats))
        .route("/api/templates", get(api::templates::list).post(api::templates::create))
        .route("/api/templates/default", get(api::templates::get_default))
        .route("/api/templates/import-html", axum::routing::post(api::template_io::import_html))
        .route("/api/templates/import-json", axum::routing::post(api::template_io::import_json))
        .route("/api/templates/assets", get(api::template_assets::list).post(api::template_assets::upload))
        .route("/api/templates/assets/:filename", get(api::template_assets::serve).delete(api::template_assets::delete_))
        .route("/api/templates/:id", get(api::templates::get_one).patch(api::templates::patch).delete(api::templates::delete_))
        .route("/api/templates/:id/export-html", get(api::template_io::export_html))
        .route("/api/templates/:id/export-json", get(api::template_io::export_json))
        .route("/api/agents/:id/generate-card", axum::routing::post(api::cards::generate_card))
        .with_state(state)
        .layer(cors)
}

async fn health() -> Json<serde_json::Value> {
    Json(json!({ "status": "ok" }))
}

pub async fn run_server(state: AppState, port: u16) -> anyhow::Result<()> {
    let app = build_router(state);
    let addr = format!("127.0.0.1:{}", port);
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!("axum server listening on http://{}", addr);
    axum::serve(listener, app).await?;
    Ok(())
}
