import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type * as Os from 'node:os'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { _resetSecretStoreForTests, setSecretStore } from '../../shared/secure-storage/secret-store'

const homeState = vi.hoisted(() => ({ dir: '' }))

vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof Os>()
  return {
    ...actual,
    homedir: () => homeState.dir
  }
})

import {
  clearBranchNameAiConfig,
  getBranchNameAiStatus,
  readBranchNameAiConfig,
  saveBranchNameAiConfig
} from './branch-name-ai-config-store'

describe('branch name AI config store', () => {
  beforeEach(() => {
    homeState.dir = mkdtempSync(join(tmpdir(), 'orca-branch-name-ai-'))
    setSecretStore({
      isEncryptionAvailable: () => true,
      encryptString: (plaintext) => Buffer.from(`sealed:${plaintext}`, 'utf8'),
      decryptString: (ciphertext) => {
        const text = ciphertext.toString('utf8')
        if (!text.startsWith('sealed:')) {
          throw new Error('foreign ciphertext')
        }
        return text.slice('sealed:'.length)
      },
      describeProtectionGap: () => null
    })
  })

  afterEach(() => {
    _resetSecretStoreForTests()
    vi.restoreAllMocks()
    rmSync(homeState.dir, { recursive: true, force: true })
  })

  it('seals the whole provider config and never returns the key in status', async () => {
    const status = await saveBranchNameAiConfig({
      baseUrl: 'http://127.0.0.1:3425/v1',
      model: 'zoudijiapi/gpt-6.2-sol',
      apiKey: 'magpie-secret'
    })

    expect(status).toMatchObject({
      configured: true,
      baseUrl: 'http://127.0.0.1:3425/v1',
      model: 'zoudijiapi/gpt-6.2-sol',
      apiKeyConfigured: true,
      apiKeyProtection: 'sealed'
    })
    expect(JSON.stringify(status)).not.toContain('magpie-secret')
    expect(await readBranchNameAiConfig()).toEqual({
      baseUrl: 'http://127.0.0.1:3425/v1',
      model: 'zoudijiapi/gpt-6.2-sol',
      apiKey: 'magpie-secret'
    })

    const raw = readFileSync(join(homeState.dir, '.orca', 'branch-name-ai.enc'), 'utf8')
    expect(raw.startsWith('orca-branch-name-ai:v1:encrypted:')).toBe(true)
    expect(raw).not.toContain('magpie-secret')
  })

  it('keeps the saved key only while the base URL reaches the same endpoint', async () => {
    await saveBranchNameAiConfig({
      baseUrl: 'http://127.0.0.1:3425/v1',
      model: 'first-model',
      apiKey: 'magpie-secret'
    })

    await saveBranchNameAiConfig({
      baseUrl: 'http://127.0.0.1:3425/v1/',
      model: 'second-model',
      apiKey: ''
    })
    expect((await readBranchNameAiConfig())?.apiKey).toBe('magpie-secret')

    await expect(
      saveBranchNameAiConfig({
        baseUrl: 'http://127.0.0.1:3425/v2',
        model: 'second-model',
        apiKey: ''
      })
    ).rejects.toThrow('Enter the API key')

    await saveBranchNameAiConfig({
      baseUrl: 'http://127.0.0.1:3425/v2',
      model: 'second-model',
      apiKey: 'new-secret'
    })
    expect(await readBranchNameAiConfig()).toEqual({
      baseUrl: 'http://127.0.0.1:3425/v2',
      model: 'second-model',
      apiKey: 'new-secret'
    })
  })

  it('rejects invalid URLs, multiline keys and a blank first key', async () => {
    await expect(
      saveBranchNameAiConfig({
        baseUrl: 'not-a-url',
        model: 'model',
        apiKey: 'magpie-secret'
      })
    ).rejects.toThrow('full Base URL')
    await expect(
      saveBranchNameAiConfig({
        baseUrl: 'http://user:pass@127.0.0.1:3425/v1',
        model: 'model',
        apiKey: 'magpie-secret'
      })
    ).rejects.toThrow('API Key field')
    await expect(
      saveBranchNameAiConfig({
        baseUrl: 'http://127.0.0.1:3425/v1',
        model: 'model',
        apiKey: 'line-one\nline-two'
      })
    ).rejects.toThrow('single line')
    await expect(
      saveBranchNameAiConfig({
        baseUrl: 'http://127.0.0.1:3425/v1',
        model: 'model',
        apiKey: ''
      })
    ).rejects.toThrow('Enter the API key')
  })

  it('clears the saved config', async () => {
    await saveBranchNameAiConfig({
      baseUrl: 'http://127.0.0.1:3425/v1',
      model: 'model',
      apiKey: 'magpie-secret'
    })

    expect(await clearBranchNameAiConfig()).toEqual({
      configured: false,
      baseUrl: '',
      model: '',
      apiKeyConfigured: false,
      apiKeyProtection: null
    })
    expect(await getBranchNameAiStatus()).toMatchObject({ configured: false })
    expect(await readBranchNameAiConfig()).toBeNull()
  })

  it('reports a corrupt saved payload as invalid instead of an unreadable key', async () => {
    await saveBranchNameAiConfig({
      baseUrl: 'http://127.0.0.1:3425/v1',
      model: 'model',
      apiKey: 'magpie-secret'
    })
    const envelope = `orca-branch-name-ai:v1:plaintext:${Buffer.from('not-json', 'utf8').toString('base64')}`
    writeFileSync(join(homeState.dir, '.orca', 'branch-name-ai.enc'), envelope, 'utf8')

    expect(await getBranchNameAiStatus()).toEqual({
      configured: false,
      baseUrl: '',
      model: '',
      apiKeyConfigured: false,
      apiKeyProtection: null,
      configInvalid: true
    })
  })

  it('rejects oversized provider settings', async () => {
    await expect(
      saveBranchNameAiConfig({
        baseUrl: `http://127.0.0.1/${'a'.repeat(2_048)}`,
        model: 'model',
        apiKey: 'key'
      })
    ).rejects.toThrow('Base URL is too long')
    await expect(
      saveBranchNameAiConfig({
        baseUrl: 'http://127.0.0.1:3425/v1',
        model: 'm'.repeat(257),
        apiKey: 'key'
      })
    ).rejects.toThrow('model name is too long')
    await expect(
      saveBranchNameAiConfig({
        baseUrl: 'http://127.0.0.1:3425/v1',
        model: 'model',
        apiKey: 'k'.repeat(4_097)
      })
    ).rejects.toThrow('API key is too long')
  })
})
