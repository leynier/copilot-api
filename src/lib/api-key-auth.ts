import type { Context, Next } from "hono"

import consola from "consola"

import { GITHUB_API_BASE_URL, standardHeaders } from "./api-config"
import { config } from "./config"

export interface RequestUser {
  id: number
  username: string
  copilotToken: string
  githubToken: string
}

export async function checkApiKey(c: Context, next: Next) {
  if (c.req.path.startsWith("/auth/") || c.req.path === "/auth") {
    return next()
  }
  const userRepo = config.userRepo
  if (!userRepo) {
    consola.debug("User repository not initialized")
    return c.json({ error: "Server not initialized" }, 503)
  }
  const authHeader = c.req.header("Authorization")
  const xApiKey = c.req.header("x-api-key")
  const token = authHeader?.replace(/^Bearer\s+/i, "") ?? xApiKey
  if (!token) {
    consola.warn("Request missing API key")
    return c.json({ error: "Missing API key" }, 401)
  }
  const user = await userRepo.findByApiKey(token)
  if (!user) {
    consola.warn("Invalid API key provided")
    return c.json({ error: "Invalid API key" }, 401)
  }
  let copilotToken = user.copilot_token
  const now = Math.floor(Date.now() / 1000)
  const tokenExpired =
    !copilotToken
    || (user.copilot_token_expires_at && user.copilot_token_expires_at < now)
  if (tokenExpired) {
    consola.debug(`Refreshing Copilot token for user ${user.github_username}`)
    try {
      const copilotResponse = await fetch(
        `${GITHUB_API_BASE_URL}/copilot_internal/v2/token`,
        {
          headers: {
            ...standardHeaders(),
            authorization: `token ${user.github_token}`,
          },
        },
      )
      if (!copilotResponse.ok) {
        consola.error(
          `Failed to refresh Copilot token for user ${user.github_username}`,
        )
        return c.json(
          { error: "Failed to get Copilot token. Please re-authenticate." },
          401,
        )
      }
      const copilotData = (await copilotResponse.json()) as {
        token: string
        expires_at: number
      }
      copilotToken = copilotData.token
      await userRepo.updateCopilotToken(
        user.id,
        copilotData.token,
        copilotData.expires_at,
      )
      consola.debug(`Copilot token refreshed for user ${user.github_username}`)
    } catch (error) {
      consola.error(
        `Error refreshing Copilot token for user ${user.github_username}:`,
        error,
      )
      return c.json(
        { error: "Failed to get Copilot token. Please re-authenticate." },
        401,
      )
    }
  }
  if (!copilotToken) {
    consola.error(`No Copilot token available for user ${user.github_username}`)
    return c.json(
      { error: "Failed to get Copilot token. Please re-authenticate." },
      401,
    )
  }
  await userRepo.updateLastUsed(user.id)
  const requestUser: RequestUser = {
    id: user.id,
    username: user.github_username,
    copilotToken,
    githubToken: user.github_token,
  }
  c.set("user", requestUser)
  consola.debug(`API key validated for user ${user.github_username}`)
  return next()
}
