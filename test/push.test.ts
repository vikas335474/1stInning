import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { buildPushRequest, base64UrlEncode } from "../worker/lib/web-push";
import { api, signUp } from "./helpers";

const VAPID = {
  publicKey: env.VAPID_PUBLIC_KEY as string,
  privateKey: env.VAPID_PRIVATE_KEY as string,
  subject: "mailto:admin@the1stinning.com",
};

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, data));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const prk = await hmac(salt, ikm);
  return (await hmac(prk, concat(info, new Uint8Array([1])))).slice(0, len);
}

describe("web push encryption", () => {
  it("produces a body a subscriber can decrypt back to the payload", async () => {
    // Stand in for a browser's push subscription keys.
    const clientKeys = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    );
    const clientPublic = new Uint8Array(await crypto.subtle.exportKey("raw", clientKeys.publicKey));
    const authSecret = crypto.getRandomValues(new Uint8Array(16));

    const subscription = {
      endpoint: "https://push.example.com/abc123",
      keys: {
        p256dh: base64UrlEncode(clientPublic),
        auth: base64UrlEncode(authSecret),
      },
    };
    const payload = JSON.stringify({ title: "New event", body: "Please RSVP", url: "/teams/1" });
    const request = await buildPushRequest(subscription, payload, VAPID);

    expect(request.headers["Content-Encoding"]).toBe("aes128gcm");
    expect(request.headers.Authorization).toMatch(/^vapid t=.+, k=.+$/);

    // Parse the aes128gcm header and decrypt as the subscriber would.
    const body = request.body;
    const salt = body.slice(0, 16);
    const idlen = body[20];
    expect(idlen).toBe(65);
    const serverPublic = body.slice(21, 21 + idlen);
    const ciphertext = body.slice(21 + idlen);

    const serverKey = await crypto.subtle.importKey(
      "raw",
      serverPublic,
      { name: "ECDH", namedCurve: "P-256" },
      false,
      [],
    );
    const shared = new Uint8Array(
      await crypto.subtle.deriveBits({ name: "ECDH", public: serverKey }, clientKeys.privateKey, 256),
    );
    const keyInfo = concat(
      new TextEncoder().encode("WebPush: info\0"),
      clientPublic,
      serverPublic,
    );
    const ikm = await hkdf(authSecret, shared, keyInfo, 32);
    const cek = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: aes128gcm\0"), 16);
    const nonce = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: nonce\0"), 12);

    const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, [
      "decrypt",
    ]);
    const decrypted = new Uint8Array(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, aesKey, ciphertext),
    );
    // Strip the 0x02 last-record delimiter.
    const text = new TextDecoder().decode(decrypted.slice(0, decrypted.length - 1));
    expect(text).toBe(payload);
  });
});

describe("push subscription routes", () => {
  const subscription = {
    endpoint: "https://push.example.com/sub-1",
    keys: { p256dh: "BExampleClientPublicKey", auth: "authSecretValue" },
  };

  it("exposes the configured VAPID public key", async () => {
    const response = await api("/api/push/vapid-public-key");
    expect(response.status).toBe(200);
    expect((await response.json()).key).toBe(VAPID.publicKey);
  });

  it("requires a signed-in user to subscribe", async () => {
    const response = await api("/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify(subscription),
    });
    expect(response.status).toBe(401);
  });

  it("stores and removes a subscription for the signed-in user", async () => {
    const email = `push-${crypto.randomUUID()}@example.com`;
    const { cookie } = await signUp(email);

    const subscribe = await api("/api/push/subscribe", {
      method: "POST",
      cookie,
      body: JSON.stringify(subscription),
    });
    expect(subscribe.status).toBe(200);

    const stored = await env.DB.prepare(
      "SELECT endpoint FROM push_subscriptions WHERE endpoint = ?",
    )
      .bind(subscription.endpoint)
      .first<{ endpoint: string }>();
    expect(stored?.endpoint).toBe(subscription.endpoint);

    const unsubscribe = await api("/api/push/unsubscribe", {
      method: "POST",
      cookie,
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    expect(unsubscribe.status).toBe(200);

    const afterwards = await env.DB.prepare(
      "SELECT endpoint FROM push_subscriptions WHERE endpoint = ?",
    )
      .bind(subscription.endpoint)
      .first();
    expect(afterwards).toBeNull();
  });
});
