import { getMainHttpClient } from '../network/http-client'
import { readFetchResponseTextWithinLimit } from '../../shared/network/fetch-response-body'
import { errorMessage } from '../../shared/errors/error-message'
import { branchNameAiChatCompletionsUrl } from '../../shared/branch-name-ai/branch-name-ai-endpoint'
import type { BranchNameAiConfig } from '../../shared/branch-name-ai/branch-name-ai-types'

const REQUEST_TIMEOUT_MS = 30_000
const REQUEST_TIMEOUT_MESSAGE = `The AI provider did not respond within ${REQUEST_TIMEOUT_MS / 1_000} seconds`
const MAX_RESPONSE_BYTES = 64 * 1024
const MAX_COMPLETION_TOKENS = 128

type ChatCompletionResponse = {
  choices?: { message?: { content?: unknown } }[]
  error?: { message?: unknown }
}

export function sanitizeBranchNameAiErrorMessage(message: string, apiKey = ''): string {
  const key = apiKey.trim()
  const exactKeyRedacted = key.length >= 4 ? message.split(key).join('[redacted]') : message
  return exactKeyRedacted
    .replace(/\bsk-[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .trim()
}

async function readProviderError(response: Response, apiKey: string): Promise<string> {
  const body = await readFetchResponseTextWithinLimit(response, MAX_RESPONSE_BYTES).catch(() => {
    void response.body?.cancel().catch(() => undefined)
    return ''
  })
  let providerMessage = ''
  try {
    const parsed = JSON.parse(body) as ChatCompletionResponse
    if (typeof parsed.error?.message === 'string') {
      providerMessage = parsed.error.message
    }
  } catch {}
  const sanitized = sanitizeBranchNameAiErrorMessage(providerMessage, apiKey)
  return sanitized || `AI provider request failed (HTTP ${response.status})`
}

export async function generateBranchNameContent(
  config: BranchNameAiConfig,
  prompt: string
): Promise<string> {
  const url = branchNameAiChatCompletionsUrl(config.baseUrl)
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  let response: Response
  try {
    response = await getMainHttpClient().fetch(url, {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      signal: timeout,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: MAX_COMPLETION_TOKENS,
        stream: false
      })
    })
  } catch (error) {
    if (timeout.aborted) {
      throw new Error(REQUEST_TIMEOUT_MESSAGE)
    }
    const detail = sanitizeBranchNameAiErrorMessage(errorMessage(error), config.apiKey)
    throw new Error(
      detail && !/^fetch failed$/i.test(detail)
        ? detail
        : 'Could not reach the AI provider. Check the Base URL and that the service is running.'
    )
  }
  if (!response.ok) {
    throw new Error(await readProviderError(response, config.apiKey))
  }
  let raw: string
  try {
    raw = await readFetchResponseTextWithinLimit(response, MAX_RESPONSE_BYTES)
  } catch (error) {
    if (timeout.aborted) {
      throw new Error(REQUEST_TIMEOUT_MESSAGE)
    }
    const detail = sanitizeBranchNameAiErrorMessage(errorMessage(error), config.apiKey)
    throw new Error(
      detail && !/^(terminated|socket hang up)$/i.test(detail)
        ? detail
        : 'Could not read the AI provider response'
    )
  }
  let parsed: ChatCompletionResponse
  try {
    parsed = JSON.parse(raw) as ChatCompletionResponse
  } catch {
    throw new Error('The AI provider returned an invalid response')
  }
  if (parsed === null || typeof parsed !== 'object') {
    throw new Error('The AI provider returned an invalid response')
  }
  const content = parsed.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    const providerMessage =
      typeof parsed.error?.message === 'string'
        ? sanitizeBranchNameAiErrorMessage(parsed.error.message, config.apiKey)
        : ''
    throw new Error(providerMessage || 'The AI provider returned an empty branch name')
  }
  return content.trim()
}
