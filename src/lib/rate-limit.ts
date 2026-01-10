import consola from "consola"

import type { State } from "./state"

import { HTTPError } from "./error"
import { sleep } from "./utils"

const lastRequestByUser = new Map<number, number>()

export async function checkRateLimit(state: State, userId: number) {
  if (state.rateLimitSeconds === undefined) return

  const now = Date.now()
  const lastRequestTimestamp = lastRequestByUser.get(userId)

  if (!lastRequestTimestamp) {
    lastRequestByUser.set(userId, now)
    return
  }

  const elapsedSeconds = (now - lastRequestTimestamp) / 1000

  if (elapsedSeconds > state.rateLimitSeconds) {
    lastRequestByUser.set(userId, now)
    return
  }

  const waitTimeSeconds = Math.ceil(state.rateLimitSeconds - elapsedSeconds)

  if (!state.rateLimitWait) {
    consola.warn(
      `Rate limit exceeded. Need to wait ${waitTimeSeconds} more seconds.`,
    )
    throw new HTTPError(
      "Rate limit exceeded",
      Response.json({ message: "Rate limit exceeded" }, { status: 429 }),
    )
  }

  const waitTimeMs = waitTimeSeconds * 1000
  consola.warn(
    `Rate limit reached. Waiting ${waitTimeSeconds} seconds before proceeding...`,
  )
  await sleep(waitTimeMs)
  lastRequestByUser.set(userId, now)
  consola.info("Rate limit wait completed, proceeding with request")
  return
}
