import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { pushSubscriptions } from "../db/schema";
import type { Env } from "../env";
import { buildPushRequest, type VapidKeys } from "./web-push";

export type PushMessage = {
  title: string;
  body: string;
  url?: string | null;
  tag?: string | null;
};

export function vapidKeys(env: Env): VapidKeys | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) {
    return null;
  }
  const subject = env.VAPID_SUBJECT?.trim() || "mailto:admin@the1stinning.com";
  return { publicKey, privateKey, subject };
}

export function isPushConfigured(env: Env): boolean {
  return vapidKeys(env) !== null;
}

// Send a push to every subscription a user has registered. Best-effort: a
// failure for one device never blocks the others or the calling request, and
// subscriptions the push service has dropped (404/410) are cleaned up.
export async function sendPushToUser(env: Env, userId: string, message: PushMessage): Promise<void> {
  const keys = vapidKeys(env);
  if (!keys) {
    return;
  }
  try {
    const db = drizzle(env.DB);
    const subscriptions = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId));
    if (subscriptions.length === 0) {
      return;
    }
    const payload = JSON.stringify({
      title: message.title,
      body: message.body,
      url: message.url ?? "/",
      tag: message.tag ?? undefined,
    });
    for (const subscription of subscriptions) {
      await deliver(
        env,
        keys,
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        payload,
      );
    }
  } catch (error) {
    console.error("Could not send push notifications", error);
  }
}

async function deliver(
  env: Env,
  keys: VapidKeys,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string,
): Promise<void> {
  try {
    const request = await buildPushRequest(subscription, payload, keys);
    const response = await fetch(request.endpoint, {
      method: "POST",
      headers: request.headers,
      body: request.body as unknown as BodyInit,
    });
    if (response.status === 404 || response.status === 410) {
      const db = drizzle(env.DB);
      await db
        .delete(pushSubscriptions)
        .where(eq(pushSubscriptions.endpoint, subscription.endpoint));
      return;
    }
    if (!response.ok) {
      console.error(`Push endpoint returned ${response.status}`);
    }
  } catch (error) {
    console.error("Could not deliver a push notification", error);
  }
}
