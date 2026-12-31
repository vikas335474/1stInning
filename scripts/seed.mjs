import { pbkdf2Sync, randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

if (process.env.NODE_ENV === "production") {
  console.error("Demo seed is local-only and will not run in production.");
  process.exit(1);
}

const DEMO_EMAIL = "coach@1stinning.local";
const DEMO_PASSWORD = randomBytes(9).toString("base64url");
const DEMO_USER_ID = "user_demo_coach";
const DEMO_PARENT_ID = "user_demo_parent";
const DEMO_PARENT_EMAIL = "parent@1stinning.local";
const DEMO_TEAM_ID = "team_riverside_u12";

function hashPassword(password) {
  const salt = Buffer.from("1stinning-demo-salt");
  const key = pbkdf2Sync(password, salt, 100000, 32, "sha256");
  return `pbkdf2$100000$${salt.toString("hex")}$${key.toString("hex")}`;
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function addDays(days, hour, minute = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString();
}

const now = new Date().toISOString();
const passwordHash = hashPassword(DEMO_PASSWORD);
const practiceStart = addDays(3, 15, 0);
const practiceEnd = addDays(3, 16, 30);
const matchStart = addDays(10, 14, 0);
const matchEnd = addDays(10, 15, 30);
const pastPracticeOneStart = addDays(-14, 15, 0);
const pastPracticeOneEnd = addDays(-14, 16, 30);
const pastPracticeTwoStart = addDays(-7, 15, 0);
const pastPracticeTwoEnd = addDays(-7, 16, 30);
const pastMatchStart = addDays(-5, 14, 0);
const pastMatchEnd = addDays(-5, 15, 30);

const sql = `
INSERT OR IGNORE INTO users (id, email, name, password_hash, email_verified_at, created_at, updated_at)
VALUES (${sqlString(DEMO_USER_ID)}, ${sqlString(DEMO_EMAIL)}, 'Alex Rivera', ${sqlString(passwordHash)}, ${sqlString(now)}, ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO users (id, email, name, password_hash, email_verified_at, created_at, updated_at)
VALUES (${sqlString(DEMO_PARENT_ID)}, ${sqlString(DEMO_PARENT_EMAIL)}, 'Priya Shah', ${sqlString(passwordHash)}, ${sqlString(now)}, ${sqlString(now)}, ${sqlString(now)});

UPDATE users
SET password_hash = ${sqlString(passwordHash)}, email_verified_at = COALESCE(email_verified_at, ${sqlString(now)}), updated_at = ${sqlString(now)}
WHERE id IN (${sqlString(DEMO_USER_ID)}, ${sqlString(DEMO_PARENT_ID)});

INSERT OR IGNORE INTO teams (id, name, sport, custom_sport, age_group, season, owner_id, plan, created_at, updated_at)
VALUES (${sqlString(DEMO_TEAM_ID)}, 'Riverside United U12', 'soccer', NULL, 'U12', '2026/27', ${sqlString(DEMO_USER_ID)}, 'free', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO team_members (id, team_id, user_id, role, status, created_at, updated_at)
VALUES ('member_demo_owner', ${sqlString(DEMO_TEAM_ID)}, ${sqlString(DEMO_USER_ID)}, 'owner', 'active', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO team_members (id, team_id, user_id, role, status, created_at, updated_at)
VALUES ('member_demo_parent', ${sqlString(DEMO_TEAM_ID)}, ${sqlString(DEMO_PARENT_ID)}, 'parent', 'active', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO players (id, team_id, name, jersey_number, position, notes, user_id, created_at, updated_at) VALUES
  ('player_maya', ${sqlString(DEMO_TEAM_ID)}, 'Maya Chen', '7', 'Forward', 'Strong first touch', NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('player_jonah', ${sqlString(DEMO_TEAM_ID)}, 'Jonah Patel', '1', 'Goalkeeper', NULL, NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('player_sam', ${sqlString(DEMO_TEAM_ID)}, 'Sam Okonkwo', '4', 'Centre back', NULL, NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('player_lucia', ${sqlString(DEMO_TEAM_ID)}, 'Lucia Romero', '10', 'Midfield', 'Captain', NULL, ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO player_guardians (id, team_id, player_id, user_id, created_at, updated_at)
VALUES ('guardian_maya_parent', ${sqlString(DEMO_TEAM_ID)}, 'player_maya', ${sqlString(DEMO_PARENT_ID)}, ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO usage_metrics (id, team_id, user_id, metric, value, period, created_at, updated_at) VALUES
  ('usage_demo_owned', NULL, ${sqlString(DEMO_USER_ID)}, 'teams_owned', 1, 'lifetime', ${sqlString(now)}, ${sqlString(now)}),
  ('usage_demo_roster', ${sqlString(DEMO_TEAM_ID)}, NULL, 'roster_players', 4, 'lifetime', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO events (id, team_id, series_id, type, title, starts_at, ends_at, location, notes, status, occurrence_index, created_at, updated_at) VALUES
  ('event_demo_practice', ${sqlString(DEMO_TEAM_ID)}, NULL, 'practice', 'Training session', ${sqlString(practiceStart)}, ${sqlString(practiceEnd)}, 'Riverside Park, Field 2', 'Bring both kits.', 'scheduled', NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('event_demo_match', ${sqlString(DEMO_TEAM_ID)}, NULL, 'match', 'League match vs Harbor FC', ${sqlString(matchStart)}, ${sqlString(matchEnd)}, 'Harbor Athletic Ground', 'Arrive 30 minutes early.', 'scheduled', NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('event_demo_practice_old_1', ${sqlString(DEMO_TEAM_ID)}, NULL, 'practice', 'Tuesday training', ${sqlString(pastPracticeOneStart)}, ${sqlString(pastPracticeOneEnd)}, 'Riverside Park, Field 2', NULL, 'scheduled', NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('event_demo_practice_old_2', ${sqlString(DEMO_TEAM_ID)}, NULL, 'practice', 'Thursday training', ${sqlString(pastPracticeTwoStart)}, ${sqlString(pastPracticeTwoEnd)}, 'Riverside Park, Field 2', NULL, 'scheduled', NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('event_demo_match_old', ${sqlString(DEMO_TEAM_ID)}, NULL, 'match', 'Friendly vs Northbridge', ${sqlString(pastMatchStart)}, ${sqlString(pastMatchEnd)}, 'Riverside Park, Field 1', NULL, 'scheduled', NULL, ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO attendance (id, team_id, event_id, player_id, status, created_at, updated_at) VALUES
  ('att_p1_maya', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_1', 'player_maya', 'absent', ${sqlString(now)}, ${sqlString(now)}),
  ('att_p1_jonah', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_1', 'player_jonah', 'absent', ${sqlString(now)}, ${sqlString(now)}),
  ('att_p1_sam', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_1', 'player_sam', 'absent', ${sqlString(now)}, ${sqlString(now)}),
  ('att_p1_lucia', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_1', 'player_lucia', 'present', ${sqlString(now)}, ${sqlString(now)}),
  ('att_p2_maya', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_2', 'player_maya', 'absent', ${sqlString(now)}, ${sqlString(now)}),
  ('att_p2_jonah', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_2', 'player_jonah', 'absent', ${sqlString(now)}, ${sqlString(now)}),
  ('att_p2_sam', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_2', 'player_sam', 'absent', ${sqlString(now)}, ${sqlString(now)}),
  ('att_p2_lucia', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_practice_old_2', 'player_lucia', 'present', ${sqlString(now)}, ${sqlString(now)}),
  ('att_m_maya', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_match_old', 'player_maya', 'present', ${sqlString(now)}, ${sqlString(now)}),
  ('att_m_jonah', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_match_old', 'player_jonah', 'late', ${sqlString(now)}, ${sqlString(now)}),
  ('att_m_sam', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_match_old', 'player_sam', 'absent', ${sqlString(now)}, ${sqlString(now)}),
  ('att_m_lucia', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_match_old', 'player_lucia', 'present', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO messages (id, team_id, author_id, kind, title, body, created_at, updated_at) VALUES
  ('msg_demo_welcome', ${sqlString(DEMO_TEAM_ID)}, ${sqlString(DEMO_USER_ID)}, 'announcement', 'Welcome to the season', 'Training is Tuesdays and Thursdays at Riverside Park. Please RSVP so we can plan numbers.', ${sqlString(now)}, ${sqlString(now)}),
  ('msg_demo_kits', ${sqlString(DEMO_TEAM_ID)}, ${sqlString(DEMO_USER_ID)}, 'announcement', 'Match day kits', 'Bring both kits to the Harbor FC match. Arrive 30 minutes early.', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO event_comments (id, team_id, event_id, author_id, body, created_at, updated_at)
VALUES ('comment_demo_match', ${sqlString(DEMO_TEAM_ID)}, 'event_demo_match', ${sqlString(DEMO_PARENT_ID)}, 'Maya can help carry the first-aid bag.', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO notifications (id, team_id, user_id, kind, title, body, href, read_at, email_attempted, email_sent, created_at, updated_at)
VALUES ('notice_demo_parent', ${sqlString(DEMO_TEAM_ID)}, ${sqlString(DEMO_PARENT_ID)}, 'announcement', 'Welcome to the season', 'Training is Tuesdays and Thursdays at Riverside Park. Please RSVP so we can plan numbers.', '/teams/team_riverside_u12/messages', NULL, 0, 0, ${sqlString(now)}, ${sqlString(now)});
`;

const file = join(tmpdir(), "first-inning-seed.sql");
writeFileSync(file, sql);

const result = spawnSync(
  "npx",
  ["wrangler", "d1", "execute", "first-inning-db", "--local", "--file", file],
  { stdio: "inherit" },
);

unlinkSync(file);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

console.log(`Seeded demo coach ${DEMO_EMAIL}`);
console.log(`Seeded demo parent ${DEMO_PARENT_EMAIL}`);
console.log(`Local demo password for this seed: ${DEMO_PASSWORD}`);
console.log("This password is generated for the local database only. It is not stored in the repository.");
console.log("Seeded upcoming training and match on Riverside United U12");
console.log("Seeded past attendance, sample announcements, and one match comment");
