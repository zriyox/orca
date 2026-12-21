import { useEffect, useState } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { toast } from 'sonner'
import type {
  BranchNameAiConfigInput,
  BranchNameAiStatus
} from '../../../../../shared/branch-name-ai/branch-name-ai-types'
import { isSameBranchNameAiEndpoint } from '../../../../../shared/branch-name-ai/branch-name-ai-endpoint'
import { translate } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { readIpcErrorMessage } from '@/runtime/errors/ipc-error'
import { Button } from '../../ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '../../ui/dialog'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'

type BranchNameAiConfigDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (status: BranchNameAiStatus) => void
}

async function saveBranchNameAiConfig(
  input: BranchNameAiConfigInput
): Promise<{ ok: true; status: BranchNameAiStatus } | { ok: false; error: unknown }> {
  try {
    return { ok: true, status: await window.api.branchNameAi.saveConfig(input) }
  } catch (error) {
    return { ok: false, error }
  }
}

export function BranchNameAiConfigDialog({
  open,
  onOpenChange,
  onSaved
}: BranchNameAiConfigDialogProps): React.JSX.Element {
  const t = useTranslate()
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [saved, setSaved] = useState<BranchNameAiStatus | null>(null)
  const [pending, setPending] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    setBaseUrl('')
    setModel('')
    setApiKey('')
    setSaved(null)
    setPending(false)
    setLoading(true)
    setLoadError(null)
    void window.api.branchNameAi
      .getStatus()
      .then((status) => {
        if (cancelled) {
          return
        }
        setBaseUrl(status.baseUrl)
        setModel(status.model)
        setSaved(status)
      })
      .catch((err) => {
        if (cancelled) {
          return
        }
        setSaved(null)
        setLoadError(
          readIpcErrorMessage(err) ??
            translate('settings.branchNameAi.loadFailed', 'Could not load AI branch name settings')
        )
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, retryToken])

  const keepsSavedKey =
    saved?.apiKeyConfigured === true && isSameBranchNameAiEndpoint(saved.baseUrl, baseUrl)
  const changedEndpoint = saved?.apiKeyConfigured === true && !keepsSavedKey
  const canSave =
    !pending &&
    !loading &&
    loadError === null &&
    baseUrl.trim() !== '' &&
    model.trim() !== '' &&
    (apiKey.trim() !== '' || keepsSavedKey)

  const handleOpenChange = (nextOpen: boolean): void => {
    if (pending) {
      return
    }
    if (!nextOpen) {
      setApiKey('')
    }
    onOpenChange(nextOpen)
  }

  const save = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault()
    if (!canSave) {
      return
    }
    setPending(true)
    const result = await saveBranchNameAiConfig({ baseUrl, model, apiKey })
    setPending(false)
    if (result.ok) {
      setApiKey('')
      onSaved(result.status)
      onOpenChange(false)
    } else {
      toast.error(
        readIpcErrorMessage(result.error) ??
          t('settings.branchNameAi.dialog.saveFailed', 'Could not save AI branch name settings')
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent busy={pending}>
        <DialogHeader>
          <DialogTitle>{t('settings.branchNameAi.title', 'AI branch names')}</DialogTitle>
          <DialogDescription>
            {t(
              'settings.branchNameAi.dialog.description',
              'Enter an OpenAI-compatible Chat Completions provider. The key is sent only to this endpoint.'
            )}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(event) => void save(event)}>
          <div className="space-y-2">
            <Label htmlFor="branch-name-ai-base-url">
              {t('settings.branchNameAi.dialog.baseUrl', 'Base URL')}
            </Label>
            <Input
              id="branch-name-ai-base-url"
              value={baseUrl}
              placeholder={t(
                'settings.branchNameAi.dialog.baseUrlPlaceholder',
                'http://127.0.0.1:3425/v1'
              )}
              spellCheck={false}
              disabled={pending || loading || loadError !== null}
              onChange={(event) => setBaseUrl(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-name-ai-model">
              {t('settings.branchNameAi.dialog.model', 'Model')}
            </Label>
            <Input
              id="branch-name-ai-model"
              value={model}
              placeholder={t('settings.branchNameAi.dialog.modelPlaceholder', 'Model name')}
              spellCheck={false}
              disabled={pending || loading || loadError !== null}
              onChange={(event) => setModel(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-name-ai-api-key">
              {t('settings.branchNameAi.dialog.apiKey', 'API key')}
            </Label>
            <Input
              id="branch-name-ai-api-key"
              type="password"
              value={apiKey}
              placeholder={
                keepsSavedKey
                  ? t('settings.branchNameAi.dialog.keySaved', 'Saved key kept')
                  : t('settings.branchNameAi.dialog.keyPlaceholder', 'sk-...')
              }
              disabled={pending || loading || loadError !== null}
              onChange={(event) => setApiKey(event.target.value)}
            />
            {changedEndpoint && apiKey.trim() === '' ? (
              <p className="text-[11px] text-muted-foreground">
                {t(
                  'settings.branchNameAi.dialog.keyForEndpoint',
                  'Enter the API key for this endpoint.'
                )}
              </p>
            ) : null}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground/70">
            <Lock className="size-3 shrink-0" />
            {t(
              'settings.branchNameAi.dialog.storageNote',
              'Stored in ~/.orca. The key is encrypted when the OS keyring is available.'
            )}
          </p>
          {loadError ? (
            <div role="alert" className="space-y-1">
              <p className="text-xs text-destructive">{loadError}</p>
              <button
                type="button"
                onClick={() => setRetryToken((value) => value + 1)}
                className="text-xs font-medium text-foreground underline underline-offset-2"
              >
                {t('settings.branchNameAi.retry', 'Try again')}
              </button>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={!canSave}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('settings.branchNameAi.dialog.save', 'Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
