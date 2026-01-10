import type { Client } from "@libsql/client"

export interface PendingAuth {
  id: number
  device_code: string
  user_code: string
  verification_uri: string
  expires_at: number
  interval_seconds: number
  created_at: number
}

export interface CreatePendingAuthData {
  device_code: string
  user_code: string
  verification_uri: string
  expires_at: number
  interval_seconds: number
}

export class PendingAuthRepository {
  private db: Client

  constructor(db: Client) {
    this.db = db
  }

  async findByDeviceCode(deviceCode: string): Promise<PendingAuth | null> {
    const result = await this.db.execute({
      sql: "SELECT * FROM pending_auth WHERE device_code = ?",
      args: [deviceCode],
    })
    if (result.rows.length === 0) return null
    return this.mapRow(result.rows[0])
  }

  async create(data: CreatePendingAuthData): Promise<PendingAuth> {
    const result = await this.db.execute({
      sql: `INSERT INTO pending_auth (device_code, user_code, verification_uri, expires_at, interval_seconds)
            VALUES (?, ?, ?, ?, ?)
            RETURNING *`,
      args: [
        data.device_code,
        data.user_code,
        data.verification_uri,
        data.expires_at,
        data.interval_seconds,
      ],
    })
    return this.mapRow(result.rows[0])
  }

  async delete(id: number): Promise<void> {
    await this.db.execute({
      sql: "DELETE FROM pending_auth WHERE id = ?",
      args: [id],
    })
  }

  async deleteByDeviceCode(deviceCode: string): Promise<void> {
    await this.db.execute({
      sql: "DELETE FROM pending_auth WHERE device_code = ?",
      args: [deviceCode],
    })
  }

  async deleteExpired(): Promise<number> {
    const now = Math.floor(Date.now() / 1000)
    const result = await this.db.execute({
      sql: "DELETE FROM pending_auth WHERE expires_at < ?",
      args: [now],
    })
    return result.rowsAffected
  }

  private mapRow(row: Record<string, unknown>): PendingAuth {
    return {
      id: row.id as number,
      device_code: row.device_code as string,
      user_code: row.user_code as string,
      verification_uri: row.verification_uri as string,
      expires_at: row.expires_at as number,
      interval_seconds: row.interval_seconds as number,
      created_at: row.created_at as number,
    }
  }
}
