import {
  buildBranchNamePrompt,
  sanitizeBranchSlug
} from '../../shared/source-control/ai/naming/branch-name-from-work'
import {
  assertBranchPrefixValid,
  type BranchPrefixSettings
} from '../../shared/git/branches/branch-prefix'
import {
  BRANCH_NAME_AI_MAX_DESCRIPTION_LENGTH,
  BRANCH_NAME_AI_MAX_REPO_PATH_LENGTH,
  type BranchNameAiConfig
} from '../../shared/branch-name-ai/branch-name-ai-types'
import { resolveLocalGitUsername } from '../git/repositories/git-username'
import {
  computeValidatedBranchName,
  getConfiguredBranchPrefix
} from '../ipc/worktrees/creation/worktree-branch-name'
import { generateBranchNameContent } from './branch-name-ai-client'
import { readBranchNameAiConfig } from './branch-name-ai-config-store'

const PROMPT_GUIDANCE =
  'Use concise lowercase English words suitable for a git branch. Do not use quotes or backticks.'

export function branchNameFromAiContent(
  content: string,
  settings: BranchPrefixSettings,
  gitUsername: string | null
): string {
  const prefix = getConfiguredBranchPrefix(settings, gitUsername)
  const slug = sanitizeBranchSlug(content, prefix)
  if (!slug) {
    throw new Error('The AI response did not contain a usable branch name')
  }
  return computeValidatedBranchName(slug, settings, gitUsername)
}

export async function generateBranchNameForDescription(args: {
  description: string
  repoPath: string
  settings: BranchPrefixSettings
}): Promise<string> {
  const description = args.description.trim()
  if (!description) {
    throw new Error('Describe the task before generating a branch name')
  }
  if (description.length > BRANCH_NAME_AI_MAX_DESCRIPTION_LENGTH) {
    throw new Error(
      `Describe the task in ${BRANCH_NAME_AI_MAX_DESCRIPTION_LENGTH} characters or fewer`
    )
  }
  const repoPath = args.repoPath.trim()
  if (!repoPath) {
    throw new Error('Select a local repository before generating a branch name')
  }
  if (repoPath.length > BRANCH_NAME_AI_MAX_REPO_PATH_LENGTH) {
    throw new Error('The repository path is too long')
  }
  if (args.settings.branchPrefix === 'custom') {
    const prefix = getConfiguredBranchPrefix(args.settings, null)
    if (prefix !== null) {
      assertBranchPrefixValid(prefix)
    }
  }
  let config: BranchNameAiConfig | null
  try {
    config = await readBranchNameAiConfig()
  } catch {
    throw new Error(
      'The saved AI branch name settings cannot be read here. Check them in Settings → Git & source control.'
    )
  }
  if (config === null) {
    throw new Error('Set up AI branch names in Settings → Git & source control first')
  }
  if (!config.baseUrl.trim() || !config.model.trim() || !config.apiKey.trim()) {
    throw new Error(
      'The saved AI branch name settings are incomplete. Set them up again in Settings → Git & source control.'
    )
  }
  const usernamePromise =
    args.settings.branchPrefix === 'git-username'
      ? resolveLocalGitUsername(repoPath).catch(() => '')
      : Promise.resolve('')
  const prompt = buildBranchNamePrompt({ firstPrompt: description }, PROMPT_GUIDANCE)
  const content = await generateBranchNameContent(config, prompt)
  const gitUsername = (await usernamePromise).trim() || null
  return branchNameFromAiContent(content, args.settings, gitUsername)
}
