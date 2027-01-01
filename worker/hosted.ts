import app from "./index";
import type { Env } from "./env";
import { hostedMigrations } from "./lib/hosted-migrations";
import { createD1, createKv, type SqlClient } from "./lib/pg-d1";
import { toPostgresSql } from "./lib/sql-text";

const cache = globalThis as unknown as {
  hostedPool?: Promise<SqlClient>;
  hostedLocal?: Promise<SqlClient>;
};

function published(): boolean {
  return (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
}

function arrayClient(query: (sql: string, params: unknown[]) => Promise<{ rows: unknown; fields?: { name: string }[] }>): SqlClient {
  return {
    async query(sql, params = []) {
      const result = await query(sql, params);
      const rows = Array.isArray(result.rows) ? result.rows : [];
      const normalized = rows.map((row) => (Array.isArray(row) ? row : Object.values(row as Record<string, unknown>)));
      const fields =
        result.fields?.map((field) => ({ name: field.name })) ??
        (rows[0] && !Array.isArray(rows[0]) ? Object.keys(rows[0] as object).map((name) => ({ name })) : []);
      return { rows: normalized, fields };
    },
  };
}

async function migrateLocal(client: SqlClient, exec: (sql: string) => Promise<void>) {
  await exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set(
    (await client.query("select name from schema_migrations")).rows.map((row) => String(row[0])),
  );
  for (const migration of hostedMigrations.filter((entry) => !done.has(entry.name))) {
    await exec(toPostgresSql(migration.sql));
    await client.query("insert into schema_migrations (name) values ($1)", [migration.name]);
  }
}

async function migratePostgres(databaseUrl: string) {
  const pg = await import("pg");
  const Client = pg.Client ?? pg.default.Client;
  const client = new Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || databaseUrl,
  });
  await client.connect();
  try {
    await client.query("select pg_advisory_lock(7272741)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set(
      (await client.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name),
    );
    for (const migration of hostedMigrations.filter((entry) => !done.has(entry.name))) {
      await client.query("begin");
      try {
        await client.query(toPostgresSql(migration.sql));
        await client.query("insert into schema_migrations (name) values ($1)", [migration.name]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.end();
  }
}

async function sqlClient(): Promise<SqlClient> {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (databaseUrl !== "") {
    cache.hostedPool ??= (async () => {
      await migratePostgres(databaseUrl);
      const pg = await import("pg");
      const Pool = pg.Pool ?? pg.default.Pool;
      const pool = new Pool({ connectionString: databaseUrl, max: 1 });
      return arrayClient(async (sql, params) =>
        pool.query({ text: sql, values: params, rowMode: "array" }),
      );
    })().catch((error: unknown) => {
      cache.hostedPool = undefined;
      throw error;
    });
    return cache.hostedPool;
  }
  if (published()) {
    throw new Error("DATABASE_URL is not set");
  }
  cache.hostedLocal ??= (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
    const client = arrayClient(async (sql, params) => db.query(sql, params, { rowMode: "array" }));
    await migrateLocal(client, async (sql) => {
      await db.exec(sql);
    });
    return client;
  })().catch((error: unknown) => {
    cache.hostedLocal = undefined;
    throw error;
  });
  return cache.hostedLocal;
}

export async function hostedEnv(): Promise<Env> {
  const client = await sqlClient();
  return {
    DB: createD1(client),
    SESSIONS: createKv(client),
    ENVIRONMENT: "production",
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    APP_ORIGIN: process.env.APP_ORIGIN,
    SITE_ADMIN_EMAIL: process.env.SITE_ADMIN_EMAIL,
  };
}

export async function handleHostedRequest(request: Request): Promise<Response> {
  try {
    const env = await hostedEnv();
    return await app.fetch(request, env);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgres://[redacted]"));
    const detail =
      message
        .replace(/postgres(?:ql)?:\/\/\S+/gi, "postgres://[redacted]")
        .split("\n")[0]
        ?.replace(/params:[\s\S]*/i, "params: [redacted]") ?? "";
    const clientError =
      detail && !/password|secret|token/i.test(detail)
        ? `The app database is not available. ${detail}`
        : "The app database is not available. Try again.";
    return Response.json({ error: clientError }, { status: 500 });
  }
}
