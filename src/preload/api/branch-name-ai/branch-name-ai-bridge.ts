import { ipcRenderer } from 'electron'
import type { PreloadApi } from '../../api-types'
import type {
  BranchNameAiConfigInput,
  BranchNameAiStatus,
  GenerateBranchNameInput,
  GenerateBranchNameResult
} from '../../../shared/branch-name-ai/branch-name-ai-types'

export const branchNameAiApi = {
  getStatus: (): Promise<BranchNameAiStatus> => ipcRenderer.invoke('branchNameAi:getStatus'),
  saveConfig: (input: BranchNameAiConfigInput): Promise<BranchNameAiStatus> =>
    ipcRenderer.invoke('branchNameAi:saveConfig', input),
  clearConfig: (): Promise<BranchNameAiStatus> => ipcRenderer.invoke('branchNameAi:clearConfig'),
  generate: (input: GenerateBranchNameInput): Promise<GenerateBranchNameResult> =>
    ipcRenderer.invoke('branchNameAi:generate', input)
} satisfies PreloadApi['branchNameAi']
