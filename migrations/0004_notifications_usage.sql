CREATE TABLE notifications (
  id TEXT PRIMARY KEY NOT NULL,
  team_id TEXT REFERENCES teams(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT,
  read_at TEXT,
  email_attempted INTEGER NOT NULL DEFAULT 0,
  email_sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX notifications_user_id_idx ON notifications (user_id);
CREATE INDEX notifications_team_id_idx ON notifications (team_id);
CREATE INDEX notifications_user_created_idx ON notifications (user_id, created_at);

INSERT OR IGNORE INTO feature_flags (id, key, enabled, description, created_at, updated_at) VALUES
  ('flag_pwa', 'pwa', 1, 'Installable app and offline schedule viewing', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'),
  ('flag_notifications', 'notifications', 1, 'In-app notices with email when a provider is configured', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'),
  ('flag_csv_export', 'csv_export', 1, 'Roster and attendance CSV export', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'),
  ('flag_seo_pages', 'seo_pages', 1, 'Sport and comparison marketing pages', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z');
