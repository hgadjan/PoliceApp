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

fn req(method: Method, uri: &str, body: Option<Value>) -> Request<Body> {
    let mut r = Request::builder().method(method).uri(uri);
    if body.is_some() {
        r = r.header("content-type", "application/json");
    }
    r.body(body.map(|v| Body::from(v.to_string())).unwrap_or(Body::empty())).unwrap()
}

async fn read(resp: axum::http::Response<Body>) -> Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn test_list_seeded_grades() {
    // Les seeds insèrent 10 grades
    let app = make_app().await;
    let resp = app.oneshot(req(Method::GET, "/api/grades", None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let list = read(resp).await;
    assert_eq!(list.as_array().unwrap().len(), 10);
}

#[tokio::test]
async fn test_create_new_grade() {
    let app = make_app().await;
    let p = json!({"libelle": "Grade Nouveau", "corps_id": 1, "ordre": 99});
    let r = app.clone().oneshot(req(Method::POST, "/api/grades", Some(p))).await.unwrap();
    assert_eq!(r.status(), StatusCode::CREATED);
    let r2 = app.oneshot(req(Method::GET, "/api/grades", None)).await.unwrap();
    let list = read(r2).await;
    assert_eq!(list.as_array().unwrap().len(), 11);
}

#[tokio::test]
async fn test_create_duplicate_libelle_returns_409() {
    // "Brigadier" existe déjà dans les seeds
    let app = make_app().await;
    let p = json!({"libelle": "Brigadier", "corps_id": 1, "ordre": 99});
    let r = app.oneshot(req(Method::POST, "/api/grades", Some(p))).await.unwrap();
    assert_eq!(r.status(), StatusCode::CONFLICT);
}

#[tokio::test]
async fn test_delete_used_grade_returns_409() {
    let app = make_app().await;
    // crée un agent qui utilise le grade id=1 (Agent)
    let agent = json!({"matricule": "test1", "nom": "X", "prenom": "Y",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
    let r = app.clone().oneshot(req(Method::POST, "/api/agents", Some(agent))).await.unwrap();
    assert_eq!(r.status(), StatusCode::CREATED);
    let r2 = app.oneshot(req(Method::DELETE, "/api/grades/1", None)).await.unwrap();
    assert_eq!(r2.status(), StatusCode::CONFLICT);
}
