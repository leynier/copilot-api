import type { Client } from "@libsql/client"

export interface User {
  id: number
  github_username: string
  github_token: string
  api_key: string
  copilot_token: string | null
  copilot_token_expires_at: number | null
  created_at: number
  last_used_at: number | null
}

export interface CreateUserData {
  github_username: string
  github_token: string
  api_key: string
  copilot_token?: string
  copilot_token_expires_at?: number
}

export class UserRepository {
  private db: Client

  constructor(db: Client) {
    this.db = db
  }

  async findByApiKey(apiKey: string): Promise<User | null> {
    const result = await this.db.execute({
      sql: "SELECT * FROM users WHERE api_key = ?",
      args: [apiKey],
    })
    if (result.rows.length === 0) return null
    return this.mapRow(result.rows[0])
  }

  async findByUsername(username: string): Promise<User | null> {
    const result = await this.db.execute({
      sql: "SELECT * FROM users WHERE github_username = ?",
      args: [username.toLowerCase()],
    })
    if (result.rows.length === 0) return null
    return this.mapRow(result.rows[0])
  }

  async create(data: CreateUserData): Promise<User> {
    const result = await this.db.execute({
      sql: `INSERT INTO users (github_username, github_token, api_key, copilot_token, copilot_token_expires_at)
            VALUES (?, ?, ?, ?, ?)
            RETURNING *`,
      args: [
        data.github_username.toLowerCase(),
        data.github_token,
        data.api_key,
        data.copilot_token ?? null,
        data.copilot_token_expires_at ?? null,
      ],
    })
    return this.mapRow(result.rows[0])
  }

  async upsert(data: CreateUserData): Promise<User> {
    const result = await this.db.execute({
      sql: `INSERT INTO users (github_username, github_token, api_key, copilot_token, copilot_token_expires_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(github_username) DO UPDATE SET
              github_token = excluded.github_token,
              api_key = excluded.api_key,
              copilot_token = excluded.copilot_token,
              copilot_token_expires_at = excluded.copilot_token_expires_at
            RETURNING *`,
      args: [
        data.github_username.toLowerCase(),
        data.github_token,
        data.api_key,
        data.copilot_token ?? null,
        data.copilot_token_expires_at ?? null,
      ],
    })
    return this.mapRow(result.rows[0])
  }

  async updateCopilotToken(
    id: number,
    token: string,
    expiresAt: number,
  ): Promise<void> {
    await this.db.execute({
      sql: "UPDATE users SET copilot_token = ?, copilot_token_expires_at = ? WHERE id = ?",
      args: [token, expiresAt, id],
    })
  }

  async updateLastUsed(id: number): Promise<void> {
    await this.db.execute({
      sql: "UPDATE users SET last_used_at = unixepoch() WHERE id = ?",
      args: [id],
    })
  }

  async delete(id: number): Promise<void> {
    await this.db.execute({
      sql: "DELETE FROM users WHERE id = ?",
      args: [id],
    })
  }

  async listAll(): Promise<Array<User>> {
    const result = await this.db.execute("SELECT * FROM users ORDER BY id")
    return result.rows.map((row) => this.mapRow(row))
  }

  private mapRow(row: Record<string, unknown>): User {
    return {
      id: row.id as number,
      github_username: row.github_username as string,
      github_token: row.github_token as string,
      api_key: row.api_key as string,
      copilot_token: row.copilot_token as string | null,
      copilot_token_expires_at: row.copilot_token_expires_at as number | null,
      created_at: row.created_at as number,
      last_used_at: row.last_used_at as number | null,
    }
  }
}
