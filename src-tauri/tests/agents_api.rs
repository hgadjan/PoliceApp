use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

use policeapp_lib::db;
use policeapp_lib::server::{build_router, AppState};

async fn make_app() -> axum::Router {
    // init_test_pool already runs migrations including seed data (corps + grades)
    let pool = db::init_test_pool().await.unwrap();
    build_router(AppState { pool })
}

fn req(method: Method, uri: &str, body: Option<Value>) -> Request<Body> {
    let mut req = Request::builder().method(method).uri(uri);
    if body.is_some() {
        req = req.header("content-type", "application/json");
    }
    let body = body.map(|v| Body::from(v.to_string())).unwrap_or(Body::empty());
    req.body(body).unwrap()
}

async fn read_json(resp: axum::http::Response<Body>) -> Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn test_list_empty() {
    let app = make_app().await;
    let resp = app.oneshot(req(Method::GET, "/api/agents", None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = read_json(resp).await;
    assert_eq!(body["total"], 0);
    assert_eq!(body["items"].as_array().unwrap().len(), 0);
}

#[tokio::test]
async fn test_create_then_get() {
    let app = make_app().await;
    let payload = json!({
        "matricule": "12345", "nom": "DUPONT", "prenom": "Jean",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1
    });
    let resp = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);
    let created = read_json(resp).await;
    let id = created["id"].as_i64().unwrap();
    let resp = app.oneshot(req(Method::GET, &format!("/api/agents/{}", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let got = read_json(resp).await;
    assert_eq!(got["matricule"], "12345");
    assert_eq!(got["statut"], "ACTIF");
}

#[tokio::test]
async fn test_create_duplicate_matricule_returns_409() {
    let app = make_app().await;
    let payload = json!({
        "matricule": "12345", "nom": "A", "prenom": "B",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1
    });
    let r1 = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload.clone()))).await.unwrap();
    assert_eq!(r1.status(), StatusCode::CREATED);
    let r2 = app.oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
    assert_eq!(r2.status(), StatusCode::CONFLICT);
}

#[tokio::test]
async fn test_get_by_matricule() {
    let app = make_app().await;
    let payload = json!({
        "matricule": "99999", "nom": "X", "prenom": "Y",
        "date_naissance": "1990-01-01", "sexe": "F", "grade_id": 1
    });
    app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
    let resp = app.oneshot(req(Method::GET, "/api/agents/by-matricule/99999", None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let agent = read_json(resp).await;
    assert_eq!(agent["nom"], "X");
}

#[tokio::test]
async fn test_patch_updates_fields() {
    let app = make_app().await;
    let payload = json!({
        "matricule": "111", "nom": "AVANT", "prenom": "Jean",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1
    });
    let created = read_json(app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap()).await;
    let id = created["id"].as_i64().unwrap();
    let resp = app.oneshot(req(Method::PATCH, &format!("/api/agents/{}", id), Some(json!({"nom": "APRES"})))).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let updated = read_json(resp).await;
    assert_eq!(updated["nom"], "APRES");
    assert_eq!(updated["prenom"], "Jean");
}

#[tokio::test]
async fn test_delete_returns_204() {
    let app = make_app().await;
    let payload = json!({
        "matricule": "222", "nom": "X", "prenom": "Y",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1
    });
    let created = read_json(app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap()).await;
    let id = created["id"].as_i64().unwrap();
    let resp = app.clone().oneshot(req(Method::DELETE, &format!("/api/agents/{}", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);
    let r2 = app.oneshot(req(Method::GET, &format!("/api/agents/{}", id), None)).await.unwrap();
    assert_eq!(r2.status(), StatusCode::NOT_FOUND);
}
