import type {
  BranchNameAiConfigInput,
  BranchNameAiStatus,
  GenerateBranchNameInput,
  GenerateBranchNameResult
} from '../../../shared/branch-name-ai/branch-name-ai-types'

export type BranchNameAiApi = {
  getStatus: () => Promise<BranchNameAiStatus>
  saveConfig: (input: BranchNameAiConfigInput) => Promise<BranchNameAiStatus>
  clearConfig: () => Promise<BranchNameAiStatus>
  generate: (input: GenerateBranchNameInput) => Promise<GenerateBranchNameResult>
}
