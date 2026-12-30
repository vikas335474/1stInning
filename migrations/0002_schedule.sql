CREATE TABLE event_series (
  id TEXT PRIMARY KEY NOT NULL,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT,
  notes TEXT,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  recurrence TEXT NOT NULL DEFAULT 'weekly',
  until_at TEXT,
  occurrence_count INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX event_series_team_id_idx ON event_series (team_id);

ALTER TABLE events ADD COLUMN notes TEXT;
ALTER TABLE events ADD COLUMN series_id TEXT REFERENCES event_series(id);
ALTER TABLE events ADD COLUMN status TEXT NOT NULL DEFAULT 'scheduled';
ALTER TABLE events ADD COLUMN occurrence_index INTEGER;
CREATE INDEX events_series_id_idx ON events (series_id);
CREATE INDEX events_team_starts_idx ON events (team_id, starts_at);

ALTER TABLE rsvps ADD COLUMN player_id TEXT REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE rsvps ADD COLUMN respondent_key TEXT;
UPDATE rsvps
SET respondent_key = 'user:' || user_id
WHERE respondent_key IS NULL AND user_id IS NOT NULL;
CREATE INDEX rsvps_event_id_idx ON rsvps (event_id);
CREATE UNIQUE INDEX rsvps_event_respondent_idx ON rsvps (event_id, respondent_key);

CREATE INDEX attendance_event_id_idx ON attendance (event_id);
CREATE INDEX attendance_player_id_idx ON attendance (player_id);
CREATE UNIQUE INDEX attendance_event_player_idx ON attendance (event_id, player_id);

CREATE TABLE player_guardians (
  id TEXT PRIMARY KEY NOT NULL,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX player_guardians_team_id_idx ON player_guardians (team_id);
CREATE INDEX player_guardians_user_id_idx ON player_guardians (user_id);
CREATE UNIQUE INDEX player_guardians_player_user_idx ON player_guardians (player_id, user_id);

CREATE TABLE rsvp_reminders (
  id TEXT PRIMARY KEY NOT NULL,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id),
  recipient_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  recipient_player_id TEXT REFERENCES players(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'in_app',
  email_attempted INTEGER NOT NULL DEFAULT 0,
  email_sent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  message TEXT NOT NULL,
  due_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX rsvp_reminders_team_id_idx ON rsvp_reminders (team_id);
CREATE INDEX rsvp_reminders_event_id_idx ON rsvp_reminders (event_id);
CREATE INDEX rsvp_reminders_recipient_user_id_idx ON rsvp_reminders (recipient_user_id);

UPDATE feature_flags
SET enabled = 1, updated_at = datetime('now')
WHERE key IN ('events', 'rsvp', 'attendance');
