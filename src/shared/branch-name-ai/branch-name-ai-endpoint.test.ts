import { describe, expect, it } from 'vitest'
import {
  branchNameAiChatCompletionsUrl,
  isSameBranchNameAiEndpoint
} from './branch-name-ai-endpoint'

describe('branchNameAiChatCompletionsUrl', () => {
  it('appends chat completions to a base URL and accepts the full endpoint', () => {
    expect(branchNameAiChatCompletionsUrl('http://127.0.0.1:3425/v1')).toBe(
      'http://127.0.0.1:3425/v1/chat/completions'
    )
    expect(branchNameAiChatCompletionsUrl('http://127.0.0.1:3425/v1/')).toBe(
      'http://127.0.0.1:3425/v1/chat/completions'
    )
    expect(branchNameAiChatCompletionsUrl('http://127.0.0.1:3425/v1/chat/completions')).toBe(
      'http://127.0.0.1:3425/v1/chat/completions'
    )
    expect(
      branchNameAiChatCompletionsUrl('https://example.test/openai/v1?api-version=2024-10-21')
    ).toBe('https://example.test/openai/v1/chat/completions?api-version=2024-10-21')
  })

  it('rejects non-http URLs and embedded credentials', () => {
    expect(() => branchNameAiChatCompletionsUrl('not a url')).toThrow('full Base URL')
    expect(() => branchNameAiChatCompletionsUrl('file:///tmp/gateway')).toThrow(
      'https:// or http://'
    )
    expect(() => branchNameAiChatCompletionsUrl('http://gateway.example.test/v1')).toThrow(
      'localhost'
    )
    expect(() => branchNameAiChatCompletionsUrl('http://user:pass@127.0.0.1:3425/v1')).toThrow(
      'API Key field'
    )
  })
})

describe('isSameBranchNameAiEndpoint', () => {
  it('treats equivalent URLs as the same endpoint and different hosts as different', () => {
    expect(
      isSameBranchNameAiEndpoint('http://127.0.0.1:3425/v1', 'http://127.0.0.1:3425/v1/')
    ).toBe(true)
    expect(isSameBranchNameAiEndpoint('http://127.0.0.1:3425/v1', 'http://127.0.0.1:3425/v2')).toBe(
      false
    )
    expect(
      isSameBranchNameAiEndpoint(
        'https://example.test/openai/v1?api-version=1',
        'https://example.test/openai/v1?api-version=2'
      )
    ).toBe(false)
    expect(isSameBranchNameAiEndpoint('bad', 'http://127.0.0.1:3425/v1')).toBe(false)
  })
})
