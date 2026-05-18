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
    if body.is_some() { r = r.header("content-type", "application/json"); }
    r.body(body.map(|v| Body::from(v.to_string())).unwrap_or(Body::empty())).unwrap()
}

async fn read(resp: axum::http::Response<Body>) -> Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn test_list_templates_empty() {
    let app = make_app().await;
    let resp = app.oneshot(req(Method::GET, "/api/templates", None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = read(resp).await;
    assert!(body.as_array().unwrap().is_empty());
}

#[tokio::test]
async fn test_create_template_valid() {
    let app = make_app().await;
    let payload = json!({"nom": "T1", "html": "<html></html>"});
    let resp = app.oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);
    let created = read(resp).await;
    assert_eq!(created["nom"], "T1");
    assert_eq!(created["par_defaut"], false);
}

#[tokio::test]
async fn test_create_template_unique_name() {
    let app = make_app().await;
    let payload = json!({"nom": "T1", "html": "<html></html>"});
    let r1 = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload.clone()))).await.unwrap();
    assert_eq!(r1.status(), StatusCode::CREATED);
    let r2 = app.oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    assert_eq!(r2.status(), StatusCode::CONFLICT);
}

#[tokio::test]
async fn test_par_defaut_swap() {
    let app = make_app().await;
    let a = json!({"nom": "A", "html": "<a/>", "par_defaut": true});
    let b = json!({"nom": "B", "html": "<b/>", "par_defaut": true});
    let ra = app.clone().oneshot(req(Method::POST, "/api/templates", Some(a))).await.unwrap();
    let id_a = read(ra).await["id"].as_i64().unwrap();
    let _rb = app.clone().oneshot(req(Method::POST, "/api/templates", Some(b))).await.unwrap();

    let resp_a = app.clone().oneshot(req(Method::GET, &format!("/api/templates/{}", id_a), None)).await.unwrap();
    let body_a = read(resp_a).await;
    assert_eq!(body_a["par_defaut"], false);

    let resp_default = app.oneshot(req(Method::GET, "/api/templates/default", None)).await.unwrap();
    assert_eq!(resp_default.status(), StatusCode::OK);
    let dft = read(resp_default).await;
    assert_eq!(dft["nom"], "B");
}

#[tokio::test]
async fn test_get_default_404_if_none() {
    let app = make_app().await;
    let resp = app.oneshot(req(Method::GET, "/api/templates/default", None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn test_delete_only_default_returns_409() {
    let app = make_app().await;
    let payload = json!({"nom": "Solo", "html": "<x/>", "par_defaut": true});
    let r = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();
    let resp = app.oneshot(req(Method::DELETE, &format!("/api/templates/{}", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::CONFLICT);
}

#[tokio::test]
async fn test_delete_non_default_succeeds() {
    let app = make_app().await;
    let payload = json!({"nom": "Maybe", "html": "<x/>"});
    let r = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();
    let resp = app.oneshot(req(Method::DELETE, &format!("/api/templates/{}", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);
}

#[tokio::test]
async fn test_import_html_creates_template() {
    use std::io::Write;
    let app = make_app().await;
    let boundary = "----testboundary";
    let mut body = Vec::new();
    write!(body, "--{}\r\n", boundary).unwrap();
    write!(body, "Content-Disposition: form-data; name=\"nom\"\r\n\r\n").unwrap();
    write!(body, "MyTemplate\r\n").unwrap();
    write!(body, "--{}\r\n", boundary).unwrap();
    write!(body, "Content-Disposition: form-data; name=\"file\"; filename=\"t.html\"\r\n").unwrap();
    write!(body, "Content-Type: text/html\r\n\r\n").unwrap();
    write!(body, "<html><body>{{{{matricule}}}}</body></html>\r\n").unwrap();
    write!(body, "--{}--\r\n", boundary).unwrap();

    let req = Request::builder()
        .method(Method::POST)
        .uri("/api/templates/import-html")
        .header("content-type", format!("multipart/form-data; boundary={}", boundary))
        .body(Body::from(body)).unwrap();

    let resp = app.oneshot(req).await.unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);
    let body = read(resp).await;
    assert_eq!(body["nom"], "MyTemplate");
    assert!(body["html"].as_str().unwrap().contains("{{matricule}}"));
}

#[tokio::test]
async fn test_export_html_returns_raw() {
    let app = make_app().await;
    let payload = json!({"nom": "Exp", "html": "<html>x</html>"});
    let r = app.clone().oneshot(req(Method::POST, "/api/templates", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();

    let resp = app.oneshot(req(Method::GET, &format!("/api/templates/{}/export-html", id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let ct = resp.headers().get("content-type").unwrap().to_str().unwrap().to_string();
    assert!(ct.contains("text/html"));
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let html = String::from_utf8(bytes.to_vec()).unwrap();
    assert_eq!(html, "<html>x</html>");
}

#[tokio::test]
async fn test_generate_card_assigns_num_carte() {
    let app = make_app().await;
    let payload = json!({"matricule": "111", "nom": "A", "prenom": "B",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
    let r = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
    let agent_id = read(r).await["id"].as_i64().unwrap();

    let resp = app.oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", agent_id), None)).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let updated = read(resp).await;
    let num = updated["num_carte"].as_str().unwrap();
    assert!(num.starts_with("NE-POL-"), "got: {}", num);
    assert!(num.ends_with("0001"), "got: {}", num);
}

#[tokio::test]
async fn test_generate_card_idempotent() {
    let app = make_app().await;
    let payload = json!({"matricule": "222", "nom": "A", "prenom": "B",
        "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
    let r = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
    let id = read(r).await["id"].as_i64().unwrap();

    let r1 = app.clone().oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", id), None)).await.unwrap();
    let n1 = read(r1).await["num_carte"].as_str().unwrap().to_string();
    let r2 = app.oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", id), None)).await.unwrap();
    let n2 = read(r2).await["num_carte"].as_str().unwrap().to_string();
    assert_eq!(n1, n2, "must be idempotent");
}

#[tokio::test]
async fn test_generate_card_increments_sequence() {
    let app = make_app().await;
    let mut nums = Vec::new();
    for i in 1..=3 {
        let payload = json!({"matricule": format!("seq-{}", i), "nom": "X", "prenom": "Y",
            "date_naissance": "1985-06-15", "sexe": "M", "grade_id": 1});
        let r = app.clone().oneshot(req(Method::POST, "/api/agents", Some(payload))).await.unwrap();
        let id = read(r).await["id"].as_i64().unwrap();
        let rg = app.clone().oneshot(req(Method::POST, &format!("/api/agents/{}/generate-card", id), None)).await.unwrap();
        nums.push(read(rg).await["num_carte"].as_str().unwrap().to_string());
    }
    assert!(nums[0].ends_with("0001"));
    assert!(nums[1].ends_with("0002"));
    assert!(nums[2].ends_with("0003"));
}
