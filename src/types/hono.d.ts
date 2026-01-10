import type { RequestUser } from "~/lib/api-key-auth"

declare module "hono" {
  interface ContextVariableMap {
    user: RequestUser
  }
}
