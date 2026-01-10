import type { ModelsResponse } from "~/services/copilot/get-models"

export interface State {
  accountType: string
  models?: ModelsResponse
  vsCodeVersion?: string
  manualApprove: boolean
  rateLimitWait: boolean
  showToken: boolean
  rateLimitSeconds?: number
}

export const state: State = {
  accountType: "individual",
  manualApprove: false,
  rateLimitWait: false,
  showToken: false,
}
