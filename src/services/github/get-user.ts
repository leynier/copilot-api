import { GITHUB_API_BASE_URL, githubHeadersWithToken } from "~/lib/api-config"
import { HTTPError } from "~/lib/error"
import { state } from "~/lib/state"

export async function getGitHubUser(githubToken: string) {
  const response = await fetch(`${GITHUB_API_BASE_URL}/user`, {
    headers: githubHeadersWithToken(githubToken, state.vsCodeVersion),
  })

  if (!response.ok) throw new HTTPError("Failed to get GitHub user", response)

  return (await response.json()) as GithubUserResponse
}

// Trimmed for the sake of simplicity
interface GithubUserResponse {
  login: string
}
