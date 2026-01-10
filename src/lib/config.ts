import type { Client } from "@libsql/client"

import type { PendingAuthRepository } from "./pending-auth-repository"
import type { UserRepository } from "./user-repository"

export interface Config {
  allowedUsers: Array<string>
  db: Client | null
  userRepo: UserRepository | null
  pendingAuthRepo: PendingAuthRepository | null
}

export const config: Config = {
  allowedUsers: [],
  db: null,
  userRepo: null,
  pendingAuthRepo: null,
}
