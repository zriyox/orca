import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Sparkles, Unlink } from 'lucide-react'
import { toast } from 'sonner'
import type { BranchNameAiStatus } from '../../../../../shared/branch-name-ai/branch-name-ai-types'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { translate } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { readIpcErrorMessage } from '@/runtime/errors/ipc-error'
import { UnsealedCredentialNotice } from '../../provider-accounts/UnsealedCredentialNotice'
import { Button } from '../../ui/button'
import { Label } from '../../ui/label'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { BranchNameAiConfigDialog } from './BranchNameAiConfigDialog'
import { getBranchNameAiSearchEntry } from './git-search'

async function clearBranchNameAiConfig(): Promise<
  { ok: true; status: BranchNameAiStatus } | { ok: false; error: unknown }
> {
  try {
    return { ok: true, status: await window.api.branchNameAi.clearConfig() }
  } catch (error) {
    return { ok: false, error }
  }
}

export function BranchNameAiSetting(): React.JSX.Element {
  const t = useTranslate()
  const webClient = isWebClientLocation()
  const [status, setStatus] = useState<BranchNameAiStatus | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const title = t('settings.branchNameAi.title', 'AI branch names')
  const description = t(
    'settings.branchNameAi.description',
    'Generate a branch name from a task description with an OpenAI-compatible API. Saved on this computer for local repositories.'
  )
  const configured = status?.configured === true
  const unreadable = status?.apiKeyUnreadable
  const sealedElsewhere = unreadable === 'sealed-elsewhere'
  const replaceableKey = unreadable === 'unreadable'
  const configInvalid = status?.configInvalid === true
  const loaded = status !== null

  const loadStatus = useCallback(async (isCancelled: () => boolean = () => false) => {
    setLoadError(null)
    try {
      const nextStatus = await window.api.branchNameAi.getStatus()
      if (!isCancelled()) {
        setStatus(nextStatus)
      }
    } catch (err) {
      if (isCancelled()) {
        return
      }
      setLoadError(
        readIpcErrorMessage(err) ??
          translate('settings.branchNameAi.loadFailed', 'Could not load AI branch name settings')
      )
    }
  }, [])

  useEffect(() => {
    if (webClient) {
      return
    }
    let cancelled = false
    void loadStatus(() => cancelled)
    return () => {
      cancelled = true
    }
  }, [loadStatus, webClient])

  const clear = async (): Promise<void> => {
    if (pending) {
      return
    }
    setPending(true)
    const result = await clearBranchNameAiConfig()
    setPending(false)
    if (result.ok) {
      setStatus(result.status)
    } else {
      toast.error(
        readIpcErrorMessage(result.error) ??
          t('settings.branchNameAi.clearFailed', 'Could not clear AI branch name settings')
      )
    }
  }

  const dialogActions = (label: string, removable: boolean): React.JSX.Element => (
    <div className="flex shrink-0 items-center gap-1.5">
      <Button
        variant="outline"
        size="sm"
        disabled={!loaded || pending}
        onClick={() => setDialogOpen(true)}
      >
        {label}
      </Button>
      {removable ? (
        <button
          type="button"
          onClick={() => void clear()}
          aria-label={t('settings.branchNameAi.removeLabel', 'Remove AI branch name settings')}
          disabled={!loaded || pending}
          className="rounded-md p-1 text-muted-foreground/50 transition-colors hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Unlink className="size-3.5" />
        </button>
      ) : null}
    </div>
  )

  let action: React.JSX.Element | null = null
  if (!webClient && loadError === null) {
    if (configured) {
      action = dialogActions(t('settings.branchNameAi.edit', 'Edit'), true)
    } else if (sealedElsewhere) {
      action = (
        <Button
          variant="outline"
          size="sm"
          disabled={!loaded || pending}
          onClick={() => void clear()}
        >
          {t('settings.branchNameAi.remove', 'Remove')}
        </Button>
      )
    } else if (replaceableKey) {
      action = dialogActions(t('settings.branchNameAi.setUp', 'Set up'), true)
    } else {
      action = dialogActions(t('settings.branchNameAi.setUp', 'Set up'), false)
    }
  }

  let notice: React.JSX.Element | null = null
  if (loadError !== null) {
    notice = (
      <div role="alert" className="space-y-1">
        <p className="text-xs text-destructive">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={pending}
          className="text-xs font-medium text-foreground underline underline-offset-2 disabled:opacity-50"
        >
          {t('settings.branchNameAi.retry', 'Try again')}
        </button>
      </div>
    )
  } else if (sealedElsewhere) {
    notice = (
      <p role="alert" className="text-xs text-destructive">
        {t(
          'settings.branchNameAi.sealedElsewhere',
          'The saved key belongs to another Orca app on this computer and cannot be read here. Change it in that app, or remove it here.'
        )}
      </p>
    )
  } else if (replaceableKey) {
    notice = (
      <p role="alert" className="text-xs text-destructive">
        {t(
          'settings.branchNameAi.unreadable',
          'A saved key cannot be read here. Set it up again to replace it, or remove it.'
        )}
      </p>
    )
  } else if (configInvalid) {
    notice = (
      <p role="alert" className="text-xs text-destructive">
        {t(
          'settings.branchNameAi.invalidConfig',
          'Saved AI branch name settings are invalid. Set them up again.'
        )}
      </p>
    )
  }

  let summary = description
  if (webClient) {
    summary = t(
      'auto.web.preloadApi.branchNameAiDesktopOnly',
      'AI branch name settings are available only in the desktop app on the computer running Orca.'
    )
  } else if (configured && status) {
    summary = `${status.baseUrl} · ${status.model}`
  }

  return (
    <SearchableSetting
      title={title}
      description={description}
      keywords={getBranchNameAiSearchEntry().keywords}
      className="space-y-3 py-3"
    >
      <div data-settings-row="" className="flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 shrink-0 text-muted-foreground" />
            <Label>{title}</Label>
            {configured ? (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <CheckCircle2 className="size-3.5" />
                {t('settings.branchNameAi.configured', 'Configured')}
              </span>
            ) : null}
          </div>
          <p className="break-all text-xs text-muted-foreground">{summary}</p>
          {notice}
        </div>
        {action}
      </div>
      {status?.apiKeyProtection === 'plaintext' ? (
        <UnsealedCredentialNotice
          protection={status.apiKeyProtection}
          credentialName={t('settings.branchNameAi.credentialName', 'AI branch name API key')}
        />
      ) : null}
      <BranchNameAiConfigDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSaved={setStatus}
      />
    </SearchableSetting>
  )
}
