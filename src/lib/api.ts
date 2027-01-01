export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });
  const contentType = response.headers.get("content-type") || "unknown";
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  } & T;
  if (!response.ok) {
    throw new ApiError(
      data.error || `The server could not complete that request (${response.status}, ${contentType}).`,
      response.status,
      data.code,
    );
  }
  return data;
}

export type User = {
  id: string;
  email: string;
  name: string;
  siteAdmin?: boolean;
};

export type Team = {
  id: string;
  name: string;
  sport: string;
  customSport: string | null;
  sportName: string;
  ageGroup: string;
  season: string;
  ownerId: string;
  plan: string;
  suspendedAt?: string | null;
  archivedAt?: string | null;
  role: string;
  labels: {
    match: string;
    practice: string;
    matchPlural: string;
    practicePlural: string;
  };
};

export type TeamHome = {
  team: Team;
  canManage: boolean;
  generatedAt: string;
  summary: { rosterSize: number; upcomingCount: number; hasPlayers: boolean; hasEvents: boolean };
  nextSession: {
    id: string;
    title: string | null;
    typeLabel: string;
    startsAt: string | null;
    endsAt: string | null;
    location: string | null;
    rosterSize: number;
    playersYes: number;
    playersNoReply: number;
  } | null;
  reviewNeeded: { id: string; title: string | null; startsAt: string | null; typeLabel: string }[];
};

export type Player = {
  id: string;
  teamId: string;
  name: string;
  jerseyNumber: string | null;
  position: string | null;
  notes: string | null;
  userId: string | null;
  hasPhoto?: boolean;
  updatedAt?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  guardianName?: string | null;
  guardianEmail?: string | null;
  guardianPhone?: string | null;
  guardianUserIds?: string[];
};

export type EventSummary = {
  id: string;
  teamId: string;
  seriesId: string | null;
  type: string | null;
  typeLabel: string;
  title: string | null;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  notes: string | null;
  status: string;
  occurrenceIndex: number | null;
  counts: { yes: number; no: number; maybe: number };
  playerCounts: { yes: number; no: number; maybe: number };
  staffCounts: { yes: number; no: number; maybe: number };
  rosterSize: number;
  playersNoReply: number;
};

export type EventPlayerRow = {
  playerId: string;
  playerName: string;
  playerLabel: string;
  jerseyNumber: string | null;
  rsvp: { status: string | null; note: string | null; userId: string | null; updatedAt: string } | null;
  attendance: string | null;
  canRsvp: boolean;
};

export type EventDetail = {
  event: EventSummary;
  canManage: boolean;
  myRsvp: { status: string | null; note: string | null } | null;
  linkedPlayerIds: string[];
  players: EventPlayerRow[];
  members: { userId: string; name: string; role: string; rsvp: { status: string | null; note: string | null } | null }[];
  unanswered: {
    players: { id: string; name: string; label: string }[];
    members: { userId: string; name: string; role: string }[];
  };
  notices: { id: string; message: string; dueAt: string }[];
  reminderInfo?: {
    reachableCount: number;
    channels: string[];
    canRemind: boolean;
    reason: "cancelled" | "past" | "none" | null;
    lastSentAt: string | null;
  };
  reminder?: {
    stored: number;
    emailed: number;
    skipped?: boolean;
    reachableCount?: number;
    channels?: string[];
    fallback: boolean;
    message: string;
  };
  copy?: CopyResult;
};

export type CopyMode = "fill" | "overwrite";

export type CopyPreview = {
  preview: { mode: CopyMode; willAdd: number; willChange: number; willKeepManual: number };
};

export type CopyResult = {
  mode: CopyMode;
  added: number;
  changed: number;
  keptManual: number;
  undo: { playerId: string; status: string | null }[];
};

export type AttendanceHistoryItem = {
  id: string;
  status: string | null;
  eventId: string;
  title: string | null;
  type: string | null;
  typeLabel: string;
  startsAt: string | null;
  eventStatus: string;
};

export type RosterImportField =
  | "name"
  | "jerseyNumber"
  | "position"
  | "email"
  | "phone"
  | "address"
  | "guardianName"
  | "guardianEmail"
  | "guardianPhone"
  | "notes";

export type RosterImportSummary = {
  total: number;
  valid: number;
  duplicates: number;
  willAdd: number;
  recognizedHeaders: string[];
  headers: string[];
  mapping: (RosterImportField | null)[];
  errors: { row: number; message: string }[];
};

export type RosterImportPreview = {
  preview: RosterImportSummary & {
    sample: { row: number; name: string; jerseyNumber: string | null; duplicate: boolean }[];
  };
};

export type RosterImportResult = { imported: RosterImportSummary & { added: number } };

export type ScheduleImportSummary = {
  sources: number;
  series: number;
  singles: number;
  totalEvents: number;
  floating: number;
  droppedRecurrence: number;
  skipped: number;
  fallbackTimeZone: string;
  calendarName: string | null;
};

export type ScheduleImportSampleRow = {
  kind: "series" | "single";
  type: string;
  title: string;
  startsAt: string;
  endsAt: string;
  occurrences: number;
  location: string | null;
  recurrenceDropped: boolean;
  floating: boolean;
};

export type ScheduleImportPreview = {
  preview: ScheduleImportSummary & { tooMany: boolean; sample: ScheduleImportSampleRow[] };
};

export type ScheduleImportResult = {
  imported: ScheduleImportSummary & { seriesCreated: number; eventsCreated: number };
};

export type Member = {
  id: string;
  userId: string;
  role: string;
  status: string;
  name: string;
  email: string;
};

export type PlayerInsight = {
  playerId: string;
  name: string;
  label: string;
  jerseyNumber: string | null;
  recorded: number;
  attended: number;
  missed: number;
  excused: number;
  attendanceRate: number | null;
  matchAppearances: number;
  matchRecorded: number;
};

export type InsightsPayload = {
  weeklySummary: string;
  practiceLabel: string;
  matchLabel: string;
  playingTimeNote: string;
  players: PlayerInsight[];
  mostPlayed: { playerId: string; name: string; label: string; matchAppearances: number }[];
  leastPlayed: { playerId: string; name: string; label: string; matchAppearances: number }[];
  hasAttendance: boolean;
  hasMatchAttendance: boolean;
};

export type Announcement = {
  id: string;
  title: string | null;
  body: string | null;
  authorId: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
};

export type EventComment = {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
};

export type CalendarInfo = {
  downloadPath: string;
  subscribeActive: boolean;
  subscribeCreatedAt: string | null;
  canManage: boolean;
};

export async function downloadFile(path: string, filename: string): Promise<void> {
  const response = await fetch(path, { credentials: "include" });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(data.error || "Could not download the file.", response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
