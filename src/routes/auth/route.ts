import { Hono } from "hono"

import {
  handleDeviceCode,
  handleLoginPage,
  handleTokenExchange,
} from "./handlers"

export const authRoutes = new Hono()

authRoutes.get("/login", handleLoginPage)
authRoutes.post("/device", handleDeviceCode)
authRoutes.post("/token", handleTokenExchange)
