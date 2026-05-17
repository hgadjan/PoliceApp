use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;
use policeapp_lib::{db, server::{build_router, AppState}};

async fn make_app() -> axum::Router {
    let pool = db::init_test_pool().await.unwrap();
    build_router(AppState { pool })
}

#[tokio::test]
async fn test_stats_empty() {
    let app = make_app().await;
    let resp = app
        .oneshot(
            Request::builder()
                .method(Method::GET)
                .uri("/api/stats")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let body: Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(body["total"], 0);
    assert_eq!(body["actifs"], 0);
}

#[tokio::test]
async fn test_stats_after_create() {
    let app = make_app().await;
    let payload = json!({"matricule": "1", "nom": "X", "prenom": "Y",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
    let _ = app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::POST)
                .uri("/api/agents")
                .header("content-type", "application/json")
                .body(Body::from(payload.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    let resp = app
        .oneshot(
            Request::builder()
                .method(Method::GET)
                .uri("/api/stats")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let body: Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(body["total"], 1);
    assert_eq!(body["actifs"], 1);
}
