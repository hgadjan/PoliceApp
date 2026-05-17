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
async fn test_list_seeded_corps() {
    let app = make_app().await;
    let resp = app.oneshot(req(Method::GET, "/api/corps", None)).await.unwrap();
    let list = read(resp).await;
    assert_eq!(list.as_array().unwrap().len(), 2); // seeds : Police Nationale + Garde Nationale
}

#[tokio::test]
async fn test_delete_used_corps_returns_409() {
    // corps id=1 (Police Nationale) est utilisé par les grades seedés
    let app = make_app().await;
    let r = app.oneshot(req(Method::DELETE, "/api/corps/1", None)).await.unwrap();
    assert_eq!(r.status(), StatusCode::CONFLICT);
}
