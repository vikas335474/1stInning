import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { notifications, teamMembers, users } from "../db/schema";
import type { Env } from "../env";
import { newId } from "./crypto";
import { sendEmail } from "./email";
import { nowIso } from "./time";

type Notice = {
  teamId: string;
  kind: string;
  title: string;
  body: string;
  href: string;
  exceptUserId?: string;
};

export async function notifyTeam(env: Env, notice: Notice): Promise<void> {
  try {
    const db = drizzle(env.DB);
    const members = await db
      .select({
        userId: teamMembers.userId,
        email: users.email,
      })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(and(eq(teamMembers.teamId, notice.teamId), eq(teamMembers.status, "active")));

    const timestamp = nowIso();
    for (const member of members) {
      if (notice.exceptUserId && member.userId === notice.exceptUserId) continue;
      await notifyUser(env, {
        teamId: notice.teamId,
        userId: member.userId,
        email: member.email,
        kind: notice.kind,
        title: notice.title,
        body: notice.body,
        href: notice.href,
        timestamp,
      });
    }
  } catch (error) {
    console.error("Could not store team notifications", error);
  }
}

export async function notifyUser(
  env: Env,
  input: {
    teamId: string | null;
    userId: string;
    email?: string | null;
    kind: string;
    title: string;
    body: string;
    href: string;
    timestamp?: string;
    skipEmail?: boolean;
    emailSent?: boolean;
  },
): Promise<void> {
  const timestamp = input.timestamp ?? nowIso();
  let emailSent = Boolean(input.emailSent);
  const emailAttempted = Boolean(input.email) && !input.skipEmail;
  if (input.email && !input.skipEmail) {
    emailSent = await sendEmail(env, {
      to: input.email,
      subject: input.title,
      text: `${input.body}\n\nOpen 1stInning to see the details.`,
    });
  }
  const db = drizzle(env.DB);
  await db.insert(notifications).values({
    id: newId(),
    teamId: input.teamId,
    userId: input.userId,
    kind: input.kind,
    title: input.title,
    body: input.body,
    href: input.href,
    readAt: null,
    emailAttempted: emailAttempted ? 1 : 0,
    emailSent: emailSent ? 1 : 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}
