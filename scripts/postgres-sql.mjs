export function toPostgresSql(sql) {
  return sql
    .replaceAll("datetime('now')", "to_char(timezone('utc', now()), 'YYYY-MM-DD HH24:MI:SS')")
    .replace(/INSERT OR IGNORE INTO/gi, "INSERT INTO")
    .replace(/INSERT INTO feature_flags([\s\S]*);/gi, (statement) => {
      if (/ON CONFLICT/i.test(statement)) return statement;
      return statement.replace(/;\s*$/, " ON CONFLICT (key) DO NOTHING;");
    });
}

export function toPostgresQuery(sql) {
  return toPostgresParams(
    sql.replace(/on conflict\s*\(([^)]+)\)/gi, (_match, columns) => {
      const cleaned = String(columns).replace(/"[^"]+"\./g, "");
      return `on conflict (${cleaned})`;
    }),
  );
}

export function toPostgresParams(sql) {
  let index = 0;
  let output = "";
  let quote = null;
  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    if (quote) {
      output += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      output += char;
      continue;
    }
    if (char === "?") {
      index += 1;
      output += `$${index}`;
      continue;
    }
    output += char;
  }
  return output;
}
