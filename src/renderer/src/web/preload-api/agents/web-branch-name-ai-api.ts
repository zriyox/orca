import type { PreloadApi } from '../../../../../preload/api-types'
import { translate } from '@/i18n/i18n'

export function createBranchNameAiApi(): PreloadApi['branchNameAi'] {
  const status = {
    configured: false,
    baseUrl: '',
    model: '',
    apiKeyConfigured: false,
    apiKeyProtection: null
  }
  const unsupported = (message: string): Promise<never> => Promise.reject(new Error(message))
  const desktopOnlyConfig = (): string =>
    translate(
      'auto.web.preloadApi.branchNameAiDesktopOnly',
      'AI branch name settings are available only in the desktop app on the computer running Orca.'
    )
  const desktopOnlyGenerate = (): string =>
    translate(
      'auto.web.preloadApi.branchNameAiGenerateDesktopOnly',
      'AI branch name generation is available only in the desktop app on the computer running Orca.'
    )
  return {
    getStatus: () => Promise.resolve({ ...status }),
    saveConfig: () => unsupported(desktopOnlyConfig()),
    clearConfig: () => unsupported(desktopOnlyConfig()),
    generate: () => unsupported(desktopOnlyGenerate())
  }
}
