// Minimal Web Push implementation using only the Web Crypto API, so it runs
// unchanged on Cloudflare Workers and on the hosted Node runtime.
//
// It signs a VAPID (RFC 8292) request token and encrypts the payload with the
// aes128gcm content encoding (RFC 8188) using the key agreement from RFC 8291.

export type PushSubscriptionInput = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

export type VapidKeys = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

export type PushRequest = {
  endpoint: string;
  headers: Record<string, string>;
  body: Uint8Array;
};

const RECORD_SIZE = 4096;
const encoder = new TextEncoder();

function base64UrlDecode(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as unknown as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, data as unknown as ArrayBuffer);
  return new Uint8Array(signature);
}

// HKDF (RFC 5869) with the one-block expand that Web Push always uses.
async function hkdf(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm);
  const expanded = await hmacSha256(prk, concat(info, new Uint8Array([1])));
  return expanded.slice(0, length);
}

function validatePublicKey(bytes: Uint8Array): Uint8Array {
  if (bytes.length !== 65 || bytes[0] !== 0x04) {
    throw new Error("Invalid subscription key");
  }
  return bytes;
}

async function importVapidSigningKey(keys: VapidKeys): Promise<CryptoKey> {
  const publicBytes = validatePublicKey(base64UrlDecode(keys.publicKey));
  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    d: keys.privateKey,
    x: base64UrlEncode(publicBytes.slice(1, 33)),
    y: base64UrlEncode(publicBytes.slice(33, 65)),
    ext: true,
  };
  return crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
  ]);
}

async function createVapidToken(keys: VapidKeys, audience: string): Promise<string> {
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = base64UrlEncode(
    encoder.encode(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
        sub: keys.subject,
      }),
    ),
  );
  const unsigned = `${header}.${payload}`;
  const signingKey = await importVapidSigningKey(keys);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signingKey,
    encoder.encode(unsigned) as unknown as ArrayBuffer,
  );
  return `${unsigned}.${base64UrlEncode(new Uint8Array(signature))}`;
}

async function encryptPayload(
  subscription: PushSubscriptionInput,
  payload: string,
): Promise<{ body: Uint8Array; serverPublicKey: Uint8Array }> {
  const clientPublic = validatePublicKey(base64UrlDecode(subscription.keys.p256dh));
  const authSecret = base64UrlDecode(subscription.keys.auth);

  const serverKeys = (await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  )) as CryptoKeyPair;
  const serverPublicKey = new Uint8Array(
    (await crypto.subtle.exportKey("raw", serverKeys.publicKey)) as ArrayBuffer,
  );

  const clientKey = await crypto.subtle.importKey(
    "raw",
    clientPublic as unknown as ArrayBuffer,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  // The runtime property is `public`; cast past the workers-types mismatch.
  const deriveAlgorithm = { name: "ECDH", public: clientKey } as unknown as Parameters<
    SubtleCrypto["deriveBits"]
  >[0];
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(deriveAlgorithm, serverKeys.privateKey, 256),
  );

  // RFC 8291: mix the shared secret with the auth secret.
  const keyInfo = concat(
    encoder.encode("WebPush: info\0"),
    clientPublic,
    serverPublicKey,
  );
  const ikm = await hkdf(authSecret, sharedSecret, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, encoder.encode("Content-Encoding: nonce\0"), 12);

  // Single record: plaintext followed by the 0x02 last-record delimiter.
  const plaintext = concat(encoder.encode(payload), new Uint8Array([0x02]));
  const aesKey = await crypto.subtle.importKey(
    "raw",
    cek as unknown as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as unknown as ArrayBuffer },
      aesKey,
      plaintext as unknown as ArrayBuffer,
    ),
  );

  // RFC 8188 aes128gcm header: salt(16) | rs(4) | idlen(1) | keyid | ciphertext.
  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, RECORD_SIZE, false);
  const body = concat(
    salt,
    recordSize,
    new Uint8Array([serverPublicKey.length]),
    serverPublicKey,
    ciphertext,
  );
  return { body, serverPublicKey };
}

export async function buildPushRequest(
  subscription: PushSubscriptionInput,
  payload: string,
  keys: VapidKeys,
  options: { ttl?: number } = {},
): Promise<PushRequest> {
  const audience = new URL(subscription.endpoint).origin;
  const token = await createVapidToken(keys, audience);
  const { body } = await encryptPayload(subscription, payload);
  return {
    endpoint: subscription.endpoint,
    headers: {
      Authorization: `vapid t=${token}, k=${keys.publicKey}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(options.ttl ?? 24 * 60 * 60),
    },
    body,
  };
}

export { base64UrlDecode, base64UrlEncode };
