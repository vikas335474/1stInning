export type Env = {
  DB: D1Database;
  SESSIONS: KVNamespace;
  ENVIRONMENT?: string;
  RESEND_API_KEY?: string;
  APP_ORIGIN?: string;
};

export type PublicUser = {
  id: string;
  email: string;
  name: string;
};
