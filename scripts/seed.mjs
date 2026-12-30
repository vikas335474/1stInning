import { pbkdf2Sync } from "node:crypto";
import { spawnSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DEMO_EMAIL = "coach@1stinning.local";
const DEMO_PASSWORD = "HarborPitch-12";
const DEMO_USER_ID = "user_demo_coach";
const DEMO_TEAM_ID = "team_riverside_u12";

function hashPassword(password) {
  const salt = Buffer.from("1stinning-demo-salt");
  const key = pbkdf2Sync(password, salt, 100000, 32, "sha256");
  return `pbkdf2$100000$${salt.toString("hex")}$${key.toString("hex")}`;
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

const now = new Date().toISOString();
const passwordHash = hashPassword(DEMO_PASSWORD);

const sql = `
INSERT OR IGNORE INTO users (id, email, name, password_hash, created_at, updated_at)
VALUES (${sqlString(DEMO_USER_ID)}, ${sqlString(DEMO_EMAIL)}, 'Alex Rivera', ${sqlString(passwordHash)}, ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO teams (id, name, sport, custom_sport, age_group, season, owner_id, plan, created_at, updated_at)
VALUES (${sqlString(DEMO_TEAM_ID)}, 'Riverside United U12', 'soccer', NULL, 'U12', '2026/27', ${sqlString(DEMO_USER_ID)}, 'free', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO team_members (id, team_id, user_id, role, status, created_at, updated_at)
VALUES ('member_demo_owner', ${sqlString(DEMO_TEAM_ID)}, ${sqlString(DEMO_USER_ID)}, 'owner', 'active', ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO players (id, team_id, name, jersey_number, position, notes, user_id, created_at, updated_at) VALUES
  ('player_maya', ${sqlString(DEMO_TEAM_ID)}, 'Maya Chen', '7', 'Forward', 'Strong first touch', NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('player_jonah', ${sqlString(DEMO_TEAM_ID)}, 'Jonah Patel', '1', 'Goalkeeper', NULL, NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('player_sam', ${sqlString(DEMO_TEAM_ID)}, 'Sam Okonkwo', '4', 'Centre back', NULL, NULL, ${sqlString(now)}, ${sqlString(now)}),
  ('player_lucia', ${sqlString(DEMO_TEAM_ID)}, 'Lucia Romero', '10', 'Midfield', 'Captain', NULL, ${sqlString(now)}, ${sqlString(now)});

INSERT OR IGNORE INTO usage_metrics (id, team_id, user_id, metric, value, period, created_at, updated_at) VALUES
  ('usage_demo_owned', NULL, ${sqlString(DEMO_USER_ID)}, 'teams_owned', 1, 'lifetime', ${sqlString(now)}, ${sqlString(now)}),
  ('usage_demo_roster', ${sqlString(DEMO_TEAM_ID)}, NULL, 'roster_players', 4, 'lifetime', ${sqlString(now)}, ${sqlString(now)});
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
