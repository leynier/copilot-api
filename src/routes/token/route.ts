import { Hono } from "hono"

export const tokenRoute = new Hono()

tokenRoute.get("/", (c) => {
  try {
    const user = c.get("user")
    return c.json({
      token: user.copilotToken,
    })
  } catch (error) {
    console.error("Error fetching token:", error)
    return c.json({ error: "Failed to fetch token", token: null }, 500)
  }
})
