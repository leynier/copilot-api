import { Hono } from "hono"

import { forwardError } from "~/lib/error"
import {
  createEmbeddings,
  type EmbeddingRequest,
} from "~/services/copilot/create-embeddings"

export const embeddingRoutes = new Hono()

embeddingRoutes.post("/", async (c) => {
  try {
    const user = c.get("user")
    const paylod = await c.req.json<EmbeddingRequest>()
    const response = await createEmbeddings(paylod, user.copilotToken)

    return c.json(response)
  } catch (error) {
    return await forwardError(c, error)
  }
})
