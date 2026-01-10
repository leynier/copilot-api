import type { Context } from "hono"

import { randomUUID } from "node:crypto"

import {
  GITHUB_API_BASE_URL,
  GITHUB_BASE_URL,
  GITHUB_CLIENT_ID,
  standardHeaders,
} from "~/lib/api-config"
import { config } from "~/lib/config"
import { HTTPError } from "~/lib/error"
import { getDeviceCode } from "~/services/github/get-device-code"

import { loginPageHtml } from "./login-page"

export function handleLoginPage(c: Context) {
  return c.html(loginPageHtml)
}

export async function handleDeviceCode(c: Context) {
  const pendingAuthRepo = config.pendingAuthRepo
  if (!pendingAuthRepo) {
    return c.json({ error: "Server not initialized" }, 500)
  }
  try {
    const deviceCode = await getDeviceCode()
    const expiresAt = Math.floor(Date.now() / 1000) + deviceCode.expires_in
    await pendingAuthRepo.create({
      device_code: deviceCode.device_code,
      user_code: deviceCode.user_code,
      verification_uri: deviceCode.verification_uri,
      expires_at: expiresAt,
      interval_seconds: deviceCode.interval,
    })
    return c.json({
      device_code: deviceCode.device_code,
      user_code: deviceCode.user_code,
      verification_uri: deviceCode.verification_uri,
      expires_in: deviceCode.expires_in,
      interval: deviceCode.interval,
    })
  } catch (error) {
    if (error instanceof HTTPError) {
      return c.json({ error: "Failed to start authentication" }, 500)
    }
    throw error
  }
}

interface TokenExchangeBody {
  device_code: string
}

interface PollResponse {
  access_token?: string
  error?: string
  error_description?: string
  interval?: number
}

async function getGitHubUsername(githubToken: string): Promise<string | null> {
  try {
    const userResponse = await fetch(`${GITHUB_API_BASE_URL}/user`, {
      headers: {
        authorization: `token ${githubToken}`,
        ...standardHeaders(),
      },
    })
    if (!userResponse.ok) {
      return null
    }
    const userData = (await userResponse.json()) as { login: string }
    return userData.login.toLowerCase()
  } catch {
    return null
  }
}

async function getCopilotTokenData(
  githubToken: string,
): Promise<{ token: string; expires_at: number } | null> {
  try {
    const copilotResponse = await fetch(
      `${GITHUB_API_BASE_URL}/copilot_internal/v2/token`,
      {
        headers: {
          ...standardHeaders(),
          authorization: `token ${githubToken}`,
        },
      },
    )
    if (copilotResponse.ok) {
      return (await copilotResponse.json()) as {
        token: string
        expires_at: number
      }
    }
    return null
  } catch {
    return null
  }
}

type PollResultResponse =
  | { success: false; response: Response }
  | { success: true; githubToken: string }

function handlePollResult(
  pollResult: PollResponse,
  pending: { interval_seconds: number },
): PollResultResponse {
  if (pollResult.error === "authorization_pending") {
    return {
      success: false,
      response: Response.json(
        { error: "authorization_pending" },
        { status: 202 },
      ),
    }
  }
  if (pollResult.error === "slow_down") {
    return {
      success: false,
      response: Response.json(
        {
          error: "slow_down",
          interval: (pollResult.interval ?? pending.interval_seconds) + 5,
        },
        { status: 202 },
      ),
    }
  }
  if (pollResult.error === "expired_token") {
    return {
      success: false,
      response: Response.json(
        { error: "Device code expired" },
        { status: 400 },
      ),
    }
  }
  if (pollResult.error || !pollResult.access_token) {
    return {
      success: false,
      response: Response.json(
        {
          error: pollResult.error ?? "Authentication failed",
          message: pollResult.error_description,
        },
        { status: 400 },
      ),
    }
  }
  return { success: true, githubToken: pollResult.access_token }
}

export async function handleTokenExchange(c: Context) {
  const pendingAuthRepo = config.pendingAuthRepo
  const userRepo = config.userRepo
  if (!pendingAuthRepo || !userRepo) {
    return c.json({ error: "Server not initialized" }, 500)
  }
  let body: TokenExchangeBody
  try {
    body = await c.req.json<TokenExchangeBody>()
  } catch {
    return c.json({ error: "Invalid request body" }, 400)
  }
  if (!body.device_code) {
    return c.json({ error: "device_code is required" }, 400)
  }
  const pending = await pendingAuthRepo.findByDeviceCode(body.device_code)
  if (!pending) {
    return c.json({ error: "Invalid or expired device code" }, 400)
  }
  const now = Math.floor(Date.now() / 1000)
  if (pending.expires_at < now) {
    await pendingAuthRepo.delete(pending.id)
    return c.json({ error: "Device code expired" }, 400)
  }
  const pollResult = await pollAccessTokenOnce(body.device_code)
  const pollResponse = handlePollResult(pollResult, pending)
  if (!pollResponse.success) {
    if (pollResult.error === "expired_token") {
      await pendingAuthRepo.delete(pending.id)
    }
    return pollResponse.response
  }
  const githubToken = pollResponse.githubToken
  const username = await getGitHubUsername(githubToken)
  if (!username) {
    return c.json({ error: "Failed to get GitHub user info" }, 500)
  }
  if (!config.allowedUsers.includes(username)) {
    await pendingAuthRepo.delete(pending.id)
    return c.json(
      {
        error: "User not authorized",
        message: `User "${username}" is not in the allowed users list`,
      },
      403,
    )
  }
  const copilotData = await getCopilotTokenData(githubToken)
  const apiKey = randomUUID()
  await userRepo.upsert({
    github_username: username,
    github_token: githubToken,
    api_key: apiKey,
    copilot_token: copilotData?.token,
    copilot_token_expires_at: copilotData?.expires_at,
  })
  await pendingAuthRepo.delete(pending.id)
  return c.json({
    api_key: apiKey,
    username,
  })
}

async function pollAccessTokenOnce(deviceCode: string): Promise<PollResponse> {
  const response = await fetch(`${GITHUB_BASE_URL}/login/oauth/access_token`, {
    method: "POST",
    headers: standardHeaders(),
    body: JSON.stringify({
      client_id: GITHUB_CLIENT_ID,
      device_code: deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    }),
  })
  if (!response.ok) {
    return { error: "request_failed" }
  }
  return (await response.json()) as PollResponse
}
