// src-tauri/src/db/mod.rs
use anyhow::{Context, Result};
use directories::ProjectDirs;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePool, SqlitePoolOptions};
use std::path::PathBuf;
use std::str::FromStr;

/// Retourne le chemin vers `<app_data>/PoliceApp/db.sqlite`.
/// Crée le dossier parent si nécessaire.
pub fn db_path() -> Result<PathBuf> {
    let proj = ProjectDirs::from("ne.gov", "PoliceApp", "PoliceApp")
        .context("Impossible de résoudre le dossier app data")?;
    let dir = proj.data_dir();
    std::fs::create_dir_all(dir)
        .with_context(|| format!("Création du dossier {:?} impossible", dir))?;
    Ok(dir.join("db.sqlite"))
}

/// Retourne le chemin du dossier `photos/` à côté de la DB.
pub fn photos_dir() -> Result<PathBuf> {
    let proj = ProjectDirs::from("ne.gov", "PoliceApp", "PoliceApp")
        .context("Impossible de résoudre le dossier app data")?;
    let dir = proj.data_dir().join("photos");
    std::fs::create_dir_all(&dir)
        .with_context(|| format!("Création du dossier {:?} impossible", dir))?;
    Ok(dir)
}

/// Retourne le chemin du dossier `templates/assets/` à côté de la DB.
pub fn templates_assets_dir() -> Result<PathBuf> {
    let proj = ProjectDirs::from("ne.gov", "PoliceApp", "PoliceApp")
        .context("Impossible de résoudre le dossier app data")?;
    let dir = proj.data_dir().join("templates").join("assets");
    std::fs::create_dir_all(&dir)
        .with_context(|| format!("Création du dossier {:?} impossible", dir))?;
    Ok(dir)
}

/// Ouvre le pool SQLite et applique les migrations embarquées.
pub async fn init_pool() -> Result<SqlitePool> {
    let path = db_path()?;
    let url = format!("sqlite://{}", path.to_string_lossy());

    let opts = SqliteConnectOptions::from_str(&url)?
        .create_if_missing(true)
        .foreign_keys(true);

    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(opts)
        .await
        .context("Connexion SQLite impossible")?;

    // Migrations embarquées au compile time depuis src-tauri/migrations/
    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .context("Échec des migrations")?;

    Ok(pool)
}

/// Pool en mémoire pour les tests.
pub async fn init_test_pool() -> Result<SqlitePool> {
    let opts = SqliteConnectOptions::from_str("sqlite::memory:")?.foreign_keys(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(opts)
        .await?;
    sqlx::migrate!("./migrations").run(&pool).await?;
    Ok(pool)
}
