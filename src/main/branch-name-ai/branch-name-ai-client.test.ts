import { afterEach, describe, expect, it, vi } from 'vitest'
import * as httpClient from '../network/http-client'
import {
  generateBranchNameContent,
  sanitizeBranchNameAiErrorMessage
} from './branch-name-ai-client'

const config = {
  baseUrl: 'http://127.0.0.1:3425/v1',
  model: 'zoudijiapi/gpt-6.2-sol',
  apiKey: 'magpie-secret'
}

function mockFetch(fetchImpl: typeof fetch): void {
  vi.spyOn(httpClient, 'getMainHttpClient').mockReturnValue({
    fetch: fetchImpl,
    proxySession: () => null
  })
}

async function captureError(action: () => Promise<unknown>): Promise<Error> {
  try {
    await action()
  } catch (error) {
    if (error instanceof Error) {
      return error
    }
    throw error
  }
  throw new Error('Expected the action to reject')
}

describe('generateBranchNameContent', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('posts an OpenAI-compatible request and returns the message content', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: ' fix login flow ' } }]
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
    )
    mockFetch(fetchMock)

    const result = await generateBranchNameContent(config, 'Generate a branch name')

    expect(result).toBe('fix login flow')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://127.0.0.1:3425/v1/chat/completions')
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('omit')
    expect(init?.redirect).toBe('error')
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    const headers = new Headers(init?.headers)
    expect(headers.get('authorization')).toBe('Bearer magpie-secret')
    expect(headers.get('content-type')).toBe('application/json')
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    expect(body).toMatchObject({
      model: config.model,
      max_tokens: 128,
      stream: false
    })
  })

  it('surfaces provider errors without leaking the API key', async () => {
    mockFetch(
      async () =>
        new Response(JSON.stringify({ error: { message: 'rejected key magpie-secret' } }), {
          status: 401
        })
    )

    const error = await captureError(() => generateBranchNameContent(config, 'prompt'))

    expect(error.message).toBe('rejected key [redacted]')
    expect(error.message).not.toContain('magpie-secret')
  })

  it('rejects responses with no usable content, including reasoning-only replies', async () => {
    mockFetch(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '', reasoning_content: 'thinking only' } }]
          }),
          { status: 200 }
        )
    )

    await expect(generateBranchNameContent(config, 'prompt')).rejects.toThrow('empty branch name')
  })

  it('rejects invalid JSON responses', async () => {
    mockFetch(async () => new Response('<html>not json</html>', { status: 200 }))
    await expect(generateBranchNameContent(config, 'prompt')).rejects.toThrow('invalid response')
  })

  it('rejects non-object JSON responses', async () => {
    mockFetch(async () => new Response('null', { status: 200 }))
    await expect(generateBranchNameContent(config, 'prompt')).rejects.toThrow('invalid response')
  })

  it('maps a provider timeout to an actionable error', async () => {
    const timeoutError = new DOMException(
      'The operation was aborted due to timeout',
      'TimeoutError'
    )
    const timeoutSpy = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(AbortSignal.abort(timeoutError))
    mockFetch(async () => {
      throw timeoutError
    })

    await expect(generateBranchNameContent(config, 'prompt')).rejects.toThrow(
      'did not respond within 30 seconds'
    )
    expect(timeoutSpy).toHaveBeenCalledWith(30_000)
  })

  it('maps a generic fetch failure to an actionable error', async () => {
    mockFetch(async () => {
      throw new TypeError('fetch failed')
    })

    await expect(generateBranchNameContent(config, 'prompt')).rejects.toThrow(
      'Could not reach the AI provider'
    )
  })
})

describe('sanitizeBranchNameAiErrorMessage', () => {
  it('redacts the exact key, sk-style keys and bearer tokens', () => {
    expect(
      sanitizeBranchNameAiErrorMessage(
        'key magpie and sk-abc123 with Bearer secret-token failed',
        'magpie'
      )
    ).toBe('key [redacted] and [redacted] with Bearer [redacted] failed')
  })
})
