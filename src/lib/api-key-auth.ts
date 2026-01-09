import type { Context, Next } from "hono"

import consola from "consola"

import { state } from "./state"

export async function checkApiKey(c: Context, next: Next) {
  if (!state.apiKeys || state.apiKeys.length === 0) {
    consola.debug("No API keys configured, rejecting request")
    return c.json({ error: "API keys not configured on server" }, 503)
  }
  const authHeader = c.req.header("Authorization")
  const xApiKey = c.req.header("x-api-key")
  const token = authHeader?.replace(/^Bearer\s+/i, "") ?? xApiKey
  if (!token) {
    consola.warn("Request missing API key")
    return c.json({ error: "Missing API key" }, 401)
  }
  if (!state.apiKeys.includes(token)) {
    consola.warn("Invalid API key provided")
    return c.json({ error: "Invalid API key" }, 401)
  }
  consola.debug("API key validated successfully")
  return next()
}
