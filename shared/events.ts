import { sportLabels } from "./sports";

export const EVENT_TYPES = ["practice", "match", "tournament"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_STATUSES = ["scheduled", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const RSVP_STATUSES = ["yes", "no", "maybe"] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

export const ATTENDANCE_STATUSES = ["present", "absent", "late", "excused"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const MAX_SERIES_OCCURRENCES = 52;
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function isEventType(value: string): value is EventType {
  return (EVENT_TYPES as readonly string[]).includes(value);
}

export function isRsvpStatus(value: string): value is RsvpStatus {
  return (RSVP_STATUSES as readonly string[]).includes(value);
}

export function isAttendanceStatus(value: string): value is AttendanceStatus {
  return (ATTENDANCE_STATUSES as readonly string[]).includes(value);
}

export function eventTypeLabel(type: string, sport: string): string {
  const labels = sportLabels(sport);
  if (type === "practice") return labels.practice;
  if (type === "match") return labels.match;
  if (type === "tournament") return "Tournament";
  return type;
}

export function selfRespondentKey(userId: string): string {
  return `user:${userId}`;
}

export function playerRespondentKey(playerId: string): string {
  return `player:${playerId}`;
}
