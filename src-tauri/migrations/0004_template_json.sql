-- src-tauri/migrations/0004_template_json.sql
ALTER TABLE template ADD COLUMN json TEXT NULL;
