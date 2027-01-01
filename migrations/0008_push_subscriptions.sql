CREATE TABLE push_subscriptions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX push_subscriptions_endpoint_idx ON push_subscriptions (endpoint);
CREATE INDEX push_subscriptions_user_id_idx ON push_subscriptions (user_id);

INSERT OR IGNORE INTO feature_flags (id, key, enabled, description, created_at, updated_at) VALUES
  ('flag_push', 'push', 1, 'Web Push notifications for announcements, events, and RSVP reminders', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z');
