-- src-tauri/migrations/0003_templates.sql

CREATE TABLE template (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nom         TEXT NOT NULL UNIQUE,
    description TEXT,
    html        TEXT NOT NULL,
    par_defaut  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_template_par_defaut ON template(par_defaut) WHERE par_defaut = 1;

CREATE TRIGGER template_updated_at AFTER UPDATE ON template
BEGIN
    UPDATE template SET updated_at = datetime('now') WHERE id = NEW.id;
END;

ALTER TABLE agent ADD COLUMN num_carte TEXT;
CREATE UNIQUE INDEX idx_agent_num_carte ON agent(num_carte) WHERE num_carte IS NOT NULL;
