#!/usr/bin/env node

import { defineCommand } from "citty"
import consola from "consola"
import { serve, type ServerHandler } from "srvx"

import { config } from "./lib/config"
import { createDatabase, initSchema } from "./lib/database"
import { PendingAuthRepository } from "./lib/pending-auth-repository"
import { initProxyFromEnv } from "./lib/proxy"
import { state } from "./lib/state"
import { UserRepository } from "./lib/user-repository"
import { cacheVSCodeVersion } from "./lib/utils"
import { server } from "./server"

interface RunServerOptions {
  port: number
  verbose: boolean
  accountType: string
  manual: boolean
  rateLimit?: number
  rateLimitWait: boolean
  showToken: boolean
  proxyEnv: boolean
}

export async function runServer(options: RunServerOptions): Promise<void> {
  if (options.proxyEnv) {
    initProxyFromEnv()
  }
  if (options.verbose) {
    consola.level = 5
    consola.info("Verbose logging enabled")
  }
  state.accountType = options.accountType
  if (options.accountType !== "individual") {
    consola.info(`Using ${options.accountType} plan GitHub account`)
  }
  state.manualApprove = options.manual
  state.rateLimitSeconds = options.rateLimit
  state.rateLimitWait = options.rateLimitWait
  state.showToken = options.showToken

  const usersEnv = process.env.USERS
  if (!usersEnv || usersEnv.trim() === "") {
    consola.error("USERS environment variable is required but not set")
    consola.error("Please set USERS: USERS=user1,user2,user3")
    process.exit(1)
  }
  config.allowedUsers = usersEnv
    .split(",")
    .map((u) => u.trim().toLowerCase())
    .filter(Boolean)
  consola.info(`Loaded ${config.allowedUsers.length} allowed user(s)`)

  const db = createDatabase()
  await initSchema(db)
  Object.assign(config, {
    db,
    userRepo: new UserRepository(db),
    pendingAuthRepo: new PendingAuthRepository(db),
  })

  await cacheVSCodeVersion()

  serve({
    fetch: server.fetch as ServerHandler,
    port: options.port,
  })
}

export const start = defineCommand({
  meta: {
    name: "start",
    description: "Start the Copilot API server",
  },
  args: {
    port: {
      alias: "p",
      type: "string",
      default: process.env.PORT ?? "4141",
      description: "Port to listen on",
    },
    verbose: {
      alias: "v",
      type: "boolean",
      default: false,
      description: "Enable verbose logging",
    },
    "account-type": {
      alias: "a",
      type: "string",
      default: "individual",
      description: "Account type to use (individual, business, enterprise)",
    },
    manual: {
      type: "boolean",
      default: false,
      description: "Enable manual request approval",
    },
    "rate-limit": {
      alias: "r",
      type: "string",
      description: "Rate limit in seconds between requests",
    },
    wait: {
      alias: "w",
      type: "boolean",
      default: false,
      description:
        "Wait instead of error when rate limit is hit. Has no effect if rate limit is not set",
    },
    "show-token": {
      type: "boolean",
      default: false,
      description: "Show tokens on fetch and refresh",
    },
    "proxy-env": {
      type: "boolean",
      default: false,
      description: "Initialize proxy from environment variables",
    },
  },
  run({ args }) {
    const rateLimitRaw = args["rate-limit"]
    const rateLimit =
      rateLimitRaw ? Number.parseInt(rateLimitRaw, 10) : undefined
    return runServer({
      port: Number.parseInt(args.port, 10),
      verbose: args.verbose,
      accountType: args["account-type"],
      manual: args.manual,
      rateLimit,
      rateLimitWait: args.wait,
      showToken: args["show-token"],
      proxyEnv: args["proxy-env"],
    })
  },
})
