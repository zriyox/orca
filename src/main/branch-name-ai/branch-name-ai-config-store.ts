import { createEncryptedApiKeyFileStore } from '../credentials/encrypted-api-key-file-store'
import {
  refuseCredentialSealedElsewhere,
  savedCredentialUnreadable
} from '../credentials/saved-credential-readability'
import type {
  BranchNameAiConfig,
  BranchNameAiConfigInput,
  BranchNameAiStatus
} from '../../shared/branch-name-ai/branch-name-ai-types'
import {
  branchNameAiChatCompletionsUrl,
  isSameBranchNameAiEndpoint
} from '../../shared/branch-name-ai/branch-name-ai-endpoint'

const store = createEncryptedApiKeyFileStore({
  fileName: 'branch-name-ai.enc',
  envelopePrefix: 'orca-branch-name-ai:v1:',
  providerLabel: 'Branch name AI',
  logScope: 'branch-name-ai'
})

const MAX_BASE_URL_LENGTH = 2_048
const MAX_MODEL_LENGTH = 256
const MAX_API_KEY_LENGTH = 4_096

export const branchNameAiConfigEnvelopeFile = store.envelopeFile

function emptyStatus(
  apiKeyUnreadable?: BranchNameAiStatus['apiKeyUnreadable']
): BranchNameAiStatus {
  return {
    configured: false,
    baseUrl: '',
    model: '',
    apiKeyConfigured: false,
    apiKeyProtection: null,
    ...(apiKeyUnreadable ? { apiKeyUnreadable } : {})
  }
}

function parseSavedConfig(raw: string): BranchNameAiConfig {
  try {
    const parsed = JSON.parse(raw) as Partial<BranchNameAiConfig> | null
    if (
      parsed !== null &&
      typeof parsed.baseUrl === 'string' &&
      typeof parsed.model === 'string' &&
      typeof parsed.apiKey === 'string'
    ) {
      return { baseUrl: parsed.baseUrl, model: parsed.model, apiKey: parsed.apiKey }
    }
  } catch {}
  throw new Error('Saved AI branch name configuration is invalid')
}

export async function readBranchNameAiConfig(): Promise<BranchNameAiConfig | null> {
  const raw = (await store.has()) ? await store.read() : null
  return raw === null ? null : parseSavedConfig(raw)
}

async function readSavedConfigQuietly(): Promise<BranchNameAiConfig | null> {
  try {
    return await readBranchNameAiConfig()
  } catch {
    return null
  }
}

export async function getBranchNameAiStatus(): Promise<BranchNameAiStatus> {
  let config: BranchNameAiConfig | null
  try {
    config = await readBranchNameAiConfig()
  } catch {
    const unreadable = await savedCredentialUnreadable(store.envelopeFile())
    if (unreadable) {
      return emptyStatus(unreadable)
    }
    return { ...emptyStatus(), configInvalid: true }
  }
  if (config === null) {
    return emptyStatus()
  }
  const configured = config.baseUrl !== '' && config.model !== '' && config.apiKey !== ''
  return {
    configured,
    baseUrl: config.baseUrl,
    model: config.model,
    apiKeyConfigured: config.apiKey !== '',
    apiKeyProtection: await store.protection(),
    ...(configured ? {} : { configInvalid: true })
  }
}

export async function resolveBranchNameAiConfigInput(
  input: BranchNameAiConfigInput
): Promise<BranchNameAiConfig> {
  const baseUrl = input.baseUrl.trim()
  const model = input.model.trim()
  const apiKey = input.apiKey.trim()
  if (baseUrl.length > MAX_BASE_URL_LENGTH) {
    throw new Error('The Base URL is too long')
  }
  branchNameAiChatCompletionsUrl(baseUrl)
  if (!model) {
    throw new Error('Enter the model name the provider expects')
  }
  if (model.length > MAX_MODEL_LENGTH) {
    throw new Error('The model name is too long')
  }
  if (/[\r\n]/.test(apiKey)) {
    throw new Error('The API key must be a single line')
  }
  if (apiKey.length > MAX_API_KEY_LENGTH) {
    throw new Error('The API key is too long')
  }
  const saved = apiKey ? null : await readSavedConfigQuietly()
  const resolvedKey =
    apiKey ||
    (saved !== null && isSameBranchNameAiEndpoint(saved.baseUrl, baseUrl) ? saved.apiKey : '')
  if (!resolvedKey) {
    throw new Error('Enter the API key for this provider')
  }
  return { baseUrl, model, apiKey: resolvedKey }
}

export async function saveBranchNameAiConfig(
  input: BranchNameAiConfigInput
): Promise<BranchNameAiStatus> {
  if ((await savedCredentialUnreadable(store.envelopeFile())) === 'sealed-elsewhere') {
    refuseCredentialSealedElsewhere('branch name AI configuration')
  }
  const config = await resolveBranchNameAiConfigInput(input)
  await store.save(JSON.stringify(config))
  return getBranchNameAiStatus()
}

export async function clearBranchNameAiConfig(): Promise<BranchNameAiStatus> {
  await store.clear()
  return getBranchNameAiStatus()
}
