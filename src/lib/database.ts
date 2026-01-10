import { createClient, type Client } from "@libsql/client"

export function createDatabase(): Client {
  const url = process.env.TURSO_DATABASE_URL
  const authToken = process.env.TURSO_AUTH_TOKEN
  if (!url) {
    return createClient({ url: "file:local.db" })
  }
  return createClient({ url, authToken })
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  github_username TEXT UNIQUE NOT NULL,
  github_token TEXT NOT NULL,
  api_key TEXT UNIQUE NOT NULL,
  copilot_token TEXT,
  copilot_token_expires_at INTEGER,
  created_at INTEGER DEFAULT (unixepoch()),
  last_used_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_users_api_key ON users(api_key);
CREATE INDEX IF NOT EXISTS idx_users_github_username ON users(github_username);

CREATE TABLE IF NOT EXISTS pending_auth (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_code TEXT UNIQUE NOT NULL,
  user_code TEXT NOT NULL,
  verification_uri TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  interval_seconds INTEGER NOT NULL,
  created_at INTEGER DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_pending_auth_device_code ON pending_auth(device_code);
`

export async function initSchema(db: Client): Promise<void> {
  const statements = SCHEMA.split(";")
    .map((s) => s.trim())
    .filter(Boolean)
  for (const statement of statements) {
    await db.execute(statement)
  }
}

export { type Client } from "@libsql/client"
