import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { readIpcErrorMessage } from '@/runtime/errors/ipc-error'
import { isRepoOnCatalogHost } from '../../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../../shared/repository/repo-types'

export type BranchNameAiRepo = Pick<Repo, 'connectionId' | 'executionHostId'>

async function requestBranchName(
  description: string,
  repoPath: string
): Promise<{ ok: true; branchName: string } | { ok: false; error: unknown }> {
  try {
    const { branchName } = await window.api.branchNameAi.generate({ description, repoPath })
    return { ok: true, branchName }
  } catch (error) {
    return { ok: false, error }
  }
}

type Props = {
  description: string
  repoPath?: string | null
  repo?: BranchNameAiRepo | null
  currentBranchName?: string
  disabled?: boolean
  size?: 'xs' | 'sm'
  onGenerated: (branchName: string) => void
}

export function BranchNameAiGenerateButton({
  description,
  repoPath,
  repo,
  currentBranchName,
  disabled = false,
  size = 'xs',
  onGenerated
}: Props): React.JSX.Element | null {
  const t = useTranslate()
  const [pending, setPending] = useState(false)
  const mountedRef = useRef(false)
  const currentBranchNameRef = useRef(currentBranchName ?? '')
  const descriptionRef = useRef(description)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    currentBranchNameRef.current = currentBranchName ?? ''
  }, [currentBranchName])

  useEffect(() => {
    descriptionRef.current = description
  }, [description])

  if (isWebClientLocation() || !repoPath || !repo || !isRepoOnCatalogHost(repo)) {
    return null
  }

  const generate = async (): Promise<void> => {
    if (pending || !description.trim()) {
      return
    }
    const descriptionAtStart = description
    const branchNameAtStart = currentBranchNameRef.current
    setPending(true)
    const result = await requestBranchName(description, repoPath)
    if (!mountedRef.current) {
      return
    }
    setPending(false)
    if (
      descriptionRef.current !== descriptionAtStart ||
      currentBranchNameRef.current !== branchNameAtStart
    ) {
      return
    }
    if (result.ok) {
      onGenerated(result.branchName)
    } else {
      toast.error(
        readIpcErrorMessage(result.error) ??
          t('workspace.branchChoice.aiGenerateFailed', 'Could not generate a branch name')
      )
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      disabled={disabled || pending || !description.trim()}
      aria-busy={pending}
      onClick={() => void generate()}
    >
      {pending ? (
        <LoaderCircle
          className="size-3.5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : (
        <Sparkles className="size-3.5" aria-hidden="true" />
      )}
      {t('workspace.branchChoice.generateWithAi', 'Generate')}
    </Button>
  )
}
