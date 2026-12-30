ALTER TABLE messages ADD COLUMN kind TEXT NOT NULL DEFAULT 'announcement';
ALTER TABLE messages ADD COLUMN title TEXT;
CREATE INDEX messages_team_kind_idx ON messages (team_id, kind, created_at);

CREATE TABLE event_comments (
  id TEXT PRIMARY KEY NOT NULL,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX event_comments_team_id_idx ON event_comments (team_id);
CREATE INDEX event_comments_event_id_idx ON event_comments (event_id);
CREATE INDEX event_comments_event_created_idx ON event_comments (event_id, created_at);

CREATE TABLE calendar_feeds (
  id TEXT PRIMARY KEY NOT NULL,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX calendar_feeds_token_hash_idx ON calendar_feeds (token_hash);
CREATE INDEX calendar_feeds_team_id_idx ON calendar_feeds (team_id);
CREATE INDEX calendar_feeds_team_active_idx ON calendar_feeds (team_id, revoked_at);

UPDATE feature_flags
SET enabled = 1, updated_at = datetime('now')
WHERE key IN ('insights', 'messaging');
