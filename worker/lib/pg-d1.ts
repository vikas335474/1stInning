import { toPostgresQuery } from "./sql-text";

type QueryResult = {
  rows: unknown[][];
  fields: { name: string }[];
};

export type SqlClient = {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
};

function objectRows(result: QueryResult): Record<string, unknown>[] {
  return result.rows.map((row) => {
    const record: Record<string, unknown> = {};
    result.fields.forEach((field, index) => {
      record[field.name] = row[index];
    });
    return record;
  });
}

class PgStatement {
  private readonly client: SqlClient;
  private readonly sql: string;
  private readonly params: unknown[];

  constructor(client: SqlClient, sql: string, params: unknown[] = []) {
    this.client = client;
    this.sql = sql;
    this.params = params;
  }

  bind(...params: unknown[]) {
    return new PgStatement(
      this.client,
      this.sql,
      params.map((value) => (value === undefined ? null : value)),
    );
  }

  private async execute() {
    return this.client.query(toPostgresQuery(this.sql), this.params);
  }

  async all() {
    const result = await this.execute();
    return { success: true, results: objectRows(result) };
  }

  async first<T = Record<string, unknown>>() {
    const result = await this.execute();
    return (objectRows(result)[0] as T | undefined) ?? null;
  }

  async run() {
    await this.execute();
    return { success: true };
  }

  async raw() {
    const result = await this.execute();
    return result.rows;
  }
}

export function createD1(client: SqlClient): D1Database {
  return {
    prepare(sql: string) {
      return new PgStatement(client, sql);
    },
    async batch(statements: PgStatement[]) {
      const results = [];
      for (const statement of statements) {
        results.push(await statement.all());
      }
      return results;
    },
  } as unknown as D1Database;
}

export function createKv(client: SqlClient): KVNamespace {
  return {
    async get(key: string) {
      const result = await client.query("SELECT value, expires_at FROM kv_store WHERE key = $1", [key]);
      const row = result.rows[0];
      if (!row) return null;
      const value = row[0];
      const expiresAt = row[1];
      if (typeof expiresAt === "string" && Date.parse(expiresAt) <= Date.now()) {
        await client.query("DELETE FROM kv_store WHERE key = $1", [key]);
        return null;
      }
      return typeof value === "string" ? value : null;
    },
    async put(key: string, value: string, options?: { expirationTtl?: number }) {
      const expiresAt = options?.expirationTtl
        ? new Date(Date.now() + options.expirationTtl * 1000).toISOString()
        : null;
      await client.query(
        `INSERT INTO kv_store (key, value, expires_at) VALUES ($1, $2, $3)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at`,
        [key, value, expiresAt],
      );
    },
    async delete(key: string) {
      await client.query("DELETE FROM kv_store WHERE key = $1", [key]);
    },
  } as unknown as KVNamespace;
}
