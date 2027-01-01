import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash"),
    emailVerifiedAt: text("email_verified_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
);

export const pendingSignups = sqliteTable(
  "pending_signups",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("pending_signups_email_idx").on(table.email),
    uniqueIndex("pending_signups_token_hash_idx").on(table.tokenHash),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
  ],
);

export const magicLinks = sqliteTable(
  "magic_links",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    consumedAt: text("consumed_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("magic_links_token_hash_idx").on(table.tokenHash),
    index("magic_links_email_idx").on(table.email),
  ],
);

export const teams = sqliteTable(
  "teams",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    sport: text("sport").notNull(),
    customSport: text("custom_sport"),
    ageGroup: text("age_group").notNull(),
    season: text("season").notNull(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id),
    plan: text("plan").notNull().default("free"),
    suspendedAt: text("suspended_at"),
    archivedAt: text("archived_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("teams_owner_id_idx").on(table.ownerId)],
);

export const teamMembers = sqliteTable(
  "team_members",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("team_members_team_user_idx").on(table.teamId, table.userId),
    index("team_members_team_id_idx").on(table.teamId),
    index("team_members_user_id_idx").on(table.userId),
  ],
);

export const players = sqliteTable(
  "players",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    jerseyNumber: text("jersey_number"),
    position: text("position"),
    notes: text("notes"),
    email: text("email"),
    phone: text("phone"),
    address: text("address"),
    guardianName: text("guardian_name"),
    guardianEmail: text("guardian_email"),
    guardianPhone: text("guardian_phone"),
    photoData: text("photo_data"),
    photoType: text("photo_type"),
    userId: text("user_id").references(() => users.id),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("players_team_id_idx").on(table.teamId)],
);

export const invites = sqliteTable(
  "invites",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    email: text("email"),
    tokenHash: text("token_hash").notNull(),
    role: text("role").notNull(),
    playerId: text("player_id").references(() => players.id),
    invitedBy: text("invited_by")
      .notNull()
      .references(() => users.id),
    expiresAt: text("expires_at").notNull(),
    acceptedAt: text("accepted_at"),
    acceptedBy: text("accepted_by").references(() => users.id),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("invites_token_hash_idx").on(table.tokenHash),
    index("invites_team_id_idx").on(table.teamId),
  ],
);

export const usageMetrics = sqliteTable(
  "usage_metrics",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id").references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    metric: text("metric").notNull(),
    value: integer("value").notNull().default(0),
    period: text("period").notNull().default("lifetime"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("usage_metrics_team_id_idx").on(table.teamId),
    index("usage_metrics_user_id_idx").on(table.userId),
  ],
);

export const featureFlags = sqliteTable("feature_flags", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  enabled: integer("enabled").notNull().default(0),
  description: text("description"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const eventSeries = sqliteTable(
  "event_series",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    location: text("location"),
    notes: text("notes"),
    startsAt: text("starts_at").notNull(),
    endsAt: text("ends_at").notNull(),
    recurrence: text("recurrence").notNull().default("weekly"),
    untilAt: text("until_at"),
    occurrenceCount: integer("occurrence_count"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("event_series_team_id_idx").on(table.teamId)],
);

export const events = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    seriesId: text("series_id").references(() => eventSeries.id, { onDelete: "set null" }),
    type: text("type"),
    title: text("title"),
    startsAt: text("starts_at"),
    endsAt: text("ends_at"),
    location: text("location"),
    notes: text("notes"),
    status: text("status").notNull().default("scheduled"),
    occurrenceIndex: integer("occurrence_index"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("events_team_id_idx").on(table.teamId),
    index("events_series_id_idx").on(table.seriesId),
    index("events_team_starts_idx").on(table.teamId, table.startsAt),
  ],
);

export const rsvps = sqliteTable(
  "rsvps",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    eventId: text("event_id").references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id),
    playerId: text("player_id").references(() => players.id, { onDelete: "cascade" }),
    respondentKey: text("respondent_key"),
    status: text("status"),
    note: text("note"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("rsvps_team_id_idx").on(table.teamId),
    index("rsvps_event_id_idx").on(table.eventId),
    uniqueIndex("rsvps_event_respondent_idx").on(table.eventId, table.respondentKey),
  ],
);

export const attendance = sqliteTable(
  "attendance",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    eventId: text("event_id").references(() => events.id, { onDelete: "cascade" }),
    playerId: text("player_id").references(() => players.id, { onDelete: "cascade" }),
    status: text("status"),
    markedBy: text("marked_by").references(() => users.id),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("attendance_team_id_idx").on(table.teamId),
    index("attendance_event_id_idx").on(table.eventId),
    index("attendance_player_id_idx").on(table.playerId),
    uniqueIndex("attendance_event_player_idx").on(table.eventId, table.playerId),
  ],
);

export const playerGuardians = sqliteTable(
  "player_guardians",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("player_guardians_team_id_idx").on(table.teamId),
    index("player_guardians_user_id_idx").on(table.userId),
    uniqueIndex("player_guardians_player_user_idx").on(table.playerId, table.userId),
  ],
);

export const rsvpReminders = sqliteTable(
  "rsvp_reminders",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    recipientUserId: text("recipient_user_id").references(() => users.id, { onDelete: "cascade" }),
    recipientPlayerId: text("recipient_player_id").references(() => players.id, {
      onDelete: "cascade",
    }),
    channel: text("channel").notNull().default("in_app"),
    emailAttempted: integer("email_attempted").notNull().default(0),
    emailSent: integer("email_sent").notNull().default(0),
    status: text("status").notNull().default("open"),
    message: text("message").notNull(),
    dueAt: text("due_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("rsvp_reminders_team_id_idx").on(table.teamId),
    index("rsvp_reminders_event_id_idx").on(table.eventId),
    index("rsvp_reminders_recipient_user_id_idx").on(table.recipientUserId),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => users.id),
    kind: text("kind").notNull().default("announcement"),
    title: text("title"),
    body: text("body"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("messages_team_id_idx").on(table.teamId),
    index("messages_team_kind_idx").on(table.teamId, table.kind, table.createdAt),
  ],
);

export const eventComments = sqliteTable(
  "event_comments",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("event_comments_team_id_idx").on(table.teamId),
    index("event_comments_event_id_idx").on(table.eventId),
    index("event_comments_event_created_idx").on(table.eventId, table.createdAt),
  ],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id").references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href"),
    readAt: text("read_at"),
    emailAttempted: integer("email_attempted").notNull().default(0),
    emailSent: integer("email_sent").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("notifications_user_id_idx").on(table.userId),
    index("notifications_team_id_idx").on(table.teamId),
    index("notifications_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const pushSubscriptions = sqliteTable(
  "push_subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("push_subscriptions_endpoint_idx").on(table.endpoint),
    index("push_subscriptions_user_id_idx").on(table.userId),
  ],
);

export const calendarFeeds = sqliteTable(
  "calendar_feeds",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    revokedAt: text("revoked_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("calendar_feeds_token_hash_idx").on(table.tokenHash),
    index("calendar_feeds_team_id_idx").on(table.teamId),
    index("calendar_feeds_team_active_idx").on(table.teamId, table.revokedAt),
  ],
);

export const siteSettings = sqliteTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const adminEvents = sqliteTable(
  "admin_events",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(),
    detail: text("detail").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("admin_events_created_idx").on(table.createdAt)],
);
