-- 0001_initial.sql
-- Schema initial : corps, grade, agent

CREATE TABLE corps (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    libelle     TEXT NOT NULL UNIQUE,
    ordre       INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE grade (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    libelle     TEXT NOT NULL UNIQUE,
    corps_id    INTEGER REFERENCES corps(id) ON DELETE RESTRICT,
    ordre       INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_grade_corps_id ON grade(corps_id);

CREATE TABLE agent (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    matricule        TEXT NOT NULL UNIQUE,
    nom              TEXT NOT NULL,
    prenom           TEXT NOT NULL,
    date_naissance   TEXT NOT NULL,
    lieu_naissance   TEXT,
    sexe             TEXT NOT NULL CHECK(sexe IN ('M','F')),
    groupe_sanguin   TEXT CHECK(groupe_sanguin IS NULL OR groupe_sanguin IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
    grade_id         INTEGER NOT NULL REFERENCES grade(id) ON DELETE RESTRICT,
    service          TEXT,
    telephone        TEXT,
    photo_path       TEXT,
    statut           TEXT NOT NULL DEFAULT 'ACTIF' CHECK(statut IN ('ACTIF','RETRAITE','SUSPENDU')),
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_agent_matricule ON agent(matricule);
CREATE INDEX idx_agent_nom ON agent(nom);
CREATE INDEX idx_agent_grade_id ON agent(grade_id);
CREATE INDEX idx_agent_statut ON agent(statut);

-- Trigger pour updated_at
CREATE TRIGGER agent_updated_at AFTER UPDATE ON agent
BEGIN
    UPDATE agent SET updated_at = datetime('now') WHERE id = NEW.id;
END;
