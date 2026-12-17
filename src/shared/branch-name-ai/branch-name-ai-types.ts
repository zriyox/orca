import type { SecretAtRestProtection } from '../secure-storage/secret-at-rest-protection'

export type BranchNameAiConfig = {
  baseUrl: string
  model: string
  apiKey: string
}

export type BranchNameAiConfigInput = BranchNameAiConfig

export type BranchNameAiStatus = {
  configured: boolean
  baseUrl: string
  model: string
  apiKeyConfigured: boolean
  apiKeyProtection: SecretAtRestProtection | null
  apiKeyUnreadable?: 'sealed-elsewhere' | 'unreadable'
  configInvalid?: true
}

export const BRANCH_NAME_AI_MAX_DESCRIPTION_LENGTH = 4_000
export const BRANCH_NAME_AI_MAX_REPO_PATH_LENGTH = 4_096

export type GenerateBranchNameInput = {
  description: string
  repoPath: string
}

export type GenerateBranchNameResult = {
  branchName: string
}
