ALTER TABLE players ADD COLUMN email TEXT;
ALTER TABLE players ADD COLUMN phone TEXT;
ALTER TABLE players ADD COLUMN address TEXT;
ALTER TABLE players ADD COLUMN guardian_name TEXT;
ALTER TABLE players ADD COLUMN guardian_email TEXT;
ALTER TABLE players ADD COLUMN guardian_phone TEXT;
ALTER TABLE players ADD COLUMN photo_data TEXT;
ALTER TABLE players ADD COLUMN photo_type TEXT;

ALTER TABLE teams ADD COLUMN suspended_at TEXT;

CREATE TABLE site_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO site_settings (key, value, updated_at) VALUES
  ('team_creation_enabled', '1', '2027-01-01T00:00:00.000Z'),
  ('free_team_limit', '3', '2027-01-01T00:00:00.000Z'),
  ('promotion_enabled', '0', '2027-01-01T00:00:00.000Z'),
  ('promotion_title', '', '2027-01-01T00:00:00.000Z'),
  ('promotion_body', '', '2027-01-01T00:00:00.000Z');

CREATE TABLE admin_events (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX admin_events_created_idx ON admin_events (created_at);
