import { isLoopbackAddress } from '../network/loopback-address'

const CHAT_COMPLETIONS_PATH = '/chat/completions'

/** Accepts a base like `http://127.0.0.1:3425/v1` or the full chat completions URL. */
export function branchNameAiChatCompletionsUrl(baseUrl: string): string {
  let url: URL
  try {
    url = new URL(baseUrl.trim())
  } catch {
    throw new Error('Enter a full Base URL, such as http://127.0.0.1:3425/v1')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('The Base URL must start with https:// or http://')
  }
  if (url.protocol === 'http:' && !isLoopbackAddress(url.hostname)) {
    throw new Error(
      'Plain http:// is only allowed for localhost; use https:// for remote providers'
    )
  }
  if (url.username || url.password) {
    throw new Error('Put the API key in the API Key field, not in the Base URL')
  }
  const pathname = url.pathname
  let end = pathname.length
  while (end > 0 && pathname[end - 1] === '/') {
    end--
  }
  const path = pathname.slice(0, end)
  url.pathname = path.endsWith(CHAT_COMPLETIONS_PATH) ? path : `${path}${CHAT_COMPLETIONS_PATH}`
  url.hash = ''
  return url.toString()
}

/** A saved key may be reused only while both base URLs reach the same endpoint. */
export function isSameBranchNameAiEndpoint(savedBaseUrl: string, baseUrl: string): boolean {
  try {
    return branchNameAiChatCompletionsUrl(savedBaseUrl) === branchNameAiChatCompletionsUrl(baseUrl)
  } catch {
    return false
  }
}
