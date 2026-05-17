-- 0002_seed.sql
-- Données initiales : corps + grades de base

INSERT INTO corps (libelle, ordre) VALUES
  ('Police Nationale', 1),
  ('Garde Nationale', 2);

INSERT INTO grade (libelle, corps_id, ordre) VALUES
  ('Agent',                        1, 1),
  ('Sous-Brigadier',               1, 2),
  ('Brigadier',                    1, 3),
  ('Brigadier-Chef',               1, 4),
  ('Inspecteur',                   1, 5),
  ('Inspecteur Divisionnaire',     1, 6),
  ('Commissaire',                  1, 7),
  ('Commissaire Divisionnaire',    1, 8),
  ('Commissaire Principal',        1, 9),
  ('Contrôleur Général',           1, 10);
