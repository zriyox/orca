import { describe, expect, it } from 'vitest'
import type { BranchPrefixSettings } from '../../shared/git/branches/branch-prefix'
import {
  branchNameFromAiContent,
  generateBranchNameForDescription
} from './branch-name-ai-commands'

describe('branchNameFromAiContent', () => {
  it('sanitizes the model output and adds the configured branch prefix once', () => {
    const settings: BranchPrefixSettings = {
      branchPrefix: 'custom',
      branchPrefixCustom: 'feature'
    }

    expect(branchNameFromAiContent('Feature/Add AI Branch Names', settings, null)).toBe(
      'feature/add-ai-branch-names'
    )
    expect(branchNameFromAiContent('feature/add-ai-branch-name-generator', settings, null)).toBe(
      'feature/add-ai-branch-name'
    )
  })

  it('uses the git username prefix and returns a prefix-free slug when disabled', () => {
    expect(
      branchNameFromAiContent('Fix Login Bug', { branchPrefix: 'git-username' }, 'alice')
    ).toBe('alice/fix-login-bug')
    expect(branchNameFromAiContent('Fix Login Bug', { branchPrefix: 'none' }, null)).toBe(
      'fix-login-bug'
    )
  })

  it('rejects output with no usable branch leaf', () => {
    const settings: BranchPrefixSettings = {
      branchPrefix: 'custom',
      branchPrefixCustom: 'feature'
    }
    expect(() => branchNameFromAiContent('feature', settings, null)).toThrow('usable branch name')
    expect(() => branchNameFromAiContent('...', { branchPrefix: 'none' }, null)).toThrow(
      'usable branch name'
    )
  })
})

describe('generateBranchNameForDescription input checks', () => {
  it('requires a description and a local repository path', async () => {
    await expect(
      generateBranchNameForDescription({
        description: '   ',
        repoPath: '/tmp/repo',
        settings: { branchPrefix: 'none' }
      })
    ).rejects.toThrow('Describe the task')
    await expect(
      generateBranchNameForDescription({
        description: 'fix login',
        repoPath: '   ',
        settings: { branchPrefix: 'none' }
      })
    ).rejects.toThrow('Select a local repository')
  })

  it('rejects an oversized description before starting a provider request', async () => {
    await expect(
      generateBranchNameForDescription({
        description: 'a'.repeat(4_001),
        repoPath: '/tmp/repo',
        settings: { branchPrefix: 'none' }
      })
    ).rejects.toThrow('4000 characters or fewer')
  })

  it('rejects an invalid custom prefix before reading provider settings', async () => {
    await expect(
      generateBranchNameForDescription({
        description: 'fix login',
        repoPath: '/tmp/repo',
        settings: { branchPrefix: 'custom', branchPrefixCustom: 'feature..bad' }
      })
    ).rejects.toThrow('Branch prefix')
  })
})
