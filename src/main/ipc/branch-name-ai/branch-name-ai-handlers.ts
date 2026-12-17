import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import type { BranchPrefixSettings } from '../../../shared/git/branches/branch-prefix'
import type {
  BranchNameAiConfigInput,
  GenerateBranchNameInput
} from '../../../shared/branch-name-ai/branch-name-ai-types'
import {
  clearBranchNameAiConfig,
  getBranchNameAiStatus,
  saveBranchNameAiConfig
} from '../../branch-name-ai/branch-name-ai-config-store'
import { generateBranchNameForDescription } from '../../branch-name-ai/branch-name-ai-commands'

function parseRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null) {
    throw new Error('Invalid AI branch name request')
  }
  return input as Record<string, unknown>
}

function parseConfigInput(input: unknown): BranchNameAiConfigInput {
  const record = parseRecord(input)
  if (
    typeof record.baseUrl !== 'string' ||
    typeof record.model !== 'string' ||
    typeof record.apiKey !== 'string'
  ) {
    throw new Error('Base URL, model and API key must be text values')
  }
  return { baseUrl: record.baseUrl, model: record.model, apiKey: record.apiKey }
}

function parseGenerateInput(input: unknown): GenerateBranchNameInput {
  const record = parseRecord(input)
  if (typeof record.description !== 'string' || typeof record.repoPath !== 'string') {
    throw new Error('Description and repository path must be text values')
  }
  return { description: record.description, repoPath: record.repoPath }
}

export function registerBranchNameAiHandlers(
  getSettings: () => BranchPrefixSettings,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle('branchNameAi:getStatus', () => getBranchNameAiStatus())
  ipc.handle('branchNameAi:saveConfig', (_event, input: unknown) =>
    saveBranchNameAiConfig(parseConfigInput(input))
  )
  ipc.handle('branchNameAi:clearConfig', () => clearBranchNameAiConfig())
  ipc.handle('branchNameAi:generate', async (_event, input: unknown) => {
    const args = parseGenerateInput(input)
    const branchName = await generateBranchNameForDescription({
      description: args.description,
      repoPath: args.repoPath,
      settings: getSettings()
    })
    return { branchName }
  })
}
