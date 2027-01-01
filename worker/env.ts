export type Env = {
  DB: D1Database;
  SESSIONS: KVNamespace;
  ENVIRONMENT?: string;
  RESEND_API_KEY?: string;
  APP_ORIGIN?: string;
  SITE_ADMIN_EMAIL?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
};

export type PublicUser = {
  id: string;
  email: string;
  name: string;
};
