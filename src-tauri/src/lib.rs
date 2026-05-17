pub mod db;
pub mod error;
pub mod server;
pub mod api;
pub mod models;

use server::AppState;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Init logging
    let _ = tracing_subscriber::fmt::try_init();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|_app| {
            // Initialise la DB et démarre axum dans une task tokio.
            // Tauri 2 fournit son propre runtime tokio via tauri::async_runtime.
            tauri::async_runtime::spawn(async move {
                match db::init_pool().await {
                    Ok(pool) => {
                        let state = AppState { pool };
                        if let Err(e) = server::run_server(state, 8765).await {
                            tracing::error!("server error: {}", e);
                        }
                    }
                    Err(e) => tracing::error!("DB init failed: {}", e),
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
