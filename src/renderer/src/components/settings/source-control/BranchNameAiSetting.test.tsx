// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BranchNameAiStatus } from '../../../../../shared/branch-name-ai/branch-name-ai-types'
import { I18nProvider } from '@/i18n/I18nProvider'
import { BranchNameAiSetting } from './BranchNameAiSetting'

const emptyStatus: BranchNameAiStatus = {
  configured: false,
  baseUrl: '',
  model: '',
  apiKeyConfigured: false,
  apiKeyProtection: null
}

const configuredStatus: BranchNameAiStatus = {
  configured: true,
  baseUrl: 'http://127.0.0.1:3425/v1',
  model: 'gpt-5.2-codex',
  apiKeyConfigured: true,
  apiKeyProtection: 'sealed'
}

const { branchNameAiApi } = vi.hoisted(() => ({
  branchNameAiApi: {
    getStatus: vi.fn(),
    saveConfig: vi.fn(),
    clearConfig: vi.fn()
  }
}))

let originalApiDescriptor: PropertyDescriptor | undefined

function renderSetting() {
  return render(
    <I18nProvider>
      <BranchNameAiSetting />
    </I18nProvider>
  )
}

beforeEach(() => {
  originalApiDescriptor = Object.getOwnPropertyDescriptor(window, 'api')
  Object.defineProperty(window, 'api', {
    configurable: true,
    writable: true,
    value: { branchNameAi: branchNameAiApi }
  })
  branchNameAiApi.getStatus.mockReset()
  branchNameAiApi.saveConfig.mockReset()
  branchNameAiApi.clearConfig.mockReset()
})

afterEach(() => {
  cleanup()
  if (originalApiDescriptor) {
    Object.defineProperty(window, 'api', originalApiDescriptor)
  } else {
    delete (window as unknown as { api?: unknown }).api
  }
})

describe('BranchNameAiSetting', () => {
  it('saves the provider config from the setup dialog without displaying the key', async () => {
    branchNameAiApi.getStatus.mockResolvedValueOnce(emptyStatus).mockResolvedValueOnce(emptyStatus)
    branchNameAiApi.saveConfig.mockResolvedValueOnce(configuredStatus)
    renderSetting()

    const setUp = await screen.findByRole('button', { name: 'Set up' })
    await waitFor(() => expect(setUp.hasAttribute('disabled')).toBe(false))
    fireEvent.click(setUp)

    const baseUrl = await screen.findByLabelText('Base URL')
    await waitFor(() => expect(baseUrl.hasAttribute('disabled')).toBe(false))
    fireEvent.change(baseUrl, {
      target: { value: 'http://127.0.0.1:3425/v1' }
    })
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'gpt-5.2-codex' } })
    const apiKey = screen.getByLabelText('API key')
    expect((apiKey as HTMLInputElement).type).toBe('password')
    fireEvent.change(apiKey, { target: { value: 'magpie' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(branchNameAiApi.saveConfig).toHaveBeenCalledWith({
        baseUrl: 'http://127.0.0.1:3425/v1',
        model: 'gpt-5.2-codex',
        apiKey: 'magpie'
      })
    )
    await screen.findByText('Configured')
    expect(screen.queryByText('magpie')).toBeNull()
    expect(screen.queryByLabelText('API key')).toBeNull()
  })

  it('keeps the saved key when editing the same endpoint and sends an empty key', async () => {
    branchNameAiApi.getStatus
      .mockResolvedValueOnce(configuredStatus)
      .mockResolvedValueOnce(configuredStatus)
    branchNameAiApi.saveConfig.mockResolvedValueOnce(configuredStatus)
    renderSetting()

    const edit = await screen.findByRole('button', { name: 'Edit' })
    await waitFor(() => expect(edit.hasAttribute('disabled')).toBe(false))
    fireEvent.click(edit)

    const baseUrl = await screen.findByLabelText('Base URL')
    await waitFor(() => expect((baseUrl as HTMLInputElement).value).toBe(configuredStatus.baseUrl))
    const apiKey = screen.getByLabelText('API key')
    expect((apiKey as HTMLInputElement).value).toBe('')
    await waitFor(() => expect(apiKey.getAttribute('placeholder')).toBe('Saved key kept'))
    const save = screen.getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false))
    fireEvent.click(save)

    await waitFor(() =>
      expect(branchNameAiApi.saveConfig).toHaveBeenCalledWith({
        baseUrl: configuredStatus.baseUrl,
        model: configuredStatus.model,
        apiKey: ''
      })
    )
  })

  it('clears a saved configuration from the row', async () => {
    branchNameAiApi.getStatus.mockResolvedValueOnce(configuredStatus)
    branchNameAiApi.clearConfig.mockResolvedValueOnce(emptyStatus)
    renderSetting()

    const remove = await screen.findByRole('button', { name: 'Remove AI branch name settings' })
    await waitFor(() => expect(remove.hasAttribute('disabled')).toBe(false))
    fireEvent.click(remove)

    await waitFor(() => expect(branchNameAiApi.clearConfig).toHaveBeenCalledTimes(1))
    await screen.findByRole('button', { name: 'Set up' })
  })

  it('shows a load error instead of offering setup when the status cannot be read', async () => {
    branchNameAiApi.getStatus.mockRejectedValueOnce(new Error('Could not read credential file'))
    renderSetting()

    expect(await screen.findByText('Could not read credential file')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Set up' })).toBeNull()
  })

  it('retries loading settings after a load failure', async () => {
    branchNameAiApi.getStatus
      .mockRejectedValueOnce(new Error('Could not read credential file'))
      .mockResolvedValueOnce(emptyStatus)
    renderSetting()

    const retry = await screen.findByRole('button', { name: 'Try again' })
    fireEvent.click(retry)

    expect(await screen.findByRole('button', { name: 'Set up' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('lets a temporarily unreadable key be replaced or removed', async () => {
    branchNameAiApi.getStatus.mockResolvedValueOnce({
      ...emptyStatus,
      apiKeyUnreadable: 'unreadable'
    })
    renderSetting()

    expect(
      await screen.findByText(
        'A saved key cannot be read here. Set it up again to replace it, or remove it.'
      )
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Set up' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove AI branch name settings' })).toBeTruthy()
  })

  it('only allows removing a key sealed by another Orca app', async () => {
    branchNameAiApi.getStatus.mockResolvedValueOnce({
      ...emptyStatus,
      apiKeyUnreadable: 'sealed-elsewhere'
    })
    renderSetting()

    expect(await screen.findByText(/belongs to another Orca app/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Set up' })).toBeNull()
  })

  it('offers setup when a saved configuration is invalid', async () => {
    branchNameAiApi.getStatus.mockResolvedValueOnce({ ...emptyStatus, configInvalid: true })
    renderSetting()

    expect(
      await screen.findByText('Saved AI branch name settings are invalid. Set them up again.')
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Set up' })).toBeTruthy()
  })

  it('keeps the setup dialog locked until a failed status read is retried', async () => {
    branchNameAiApi.getStatus
      .mockResolvedValueOnce(emptyStatus)
      .mockRejectedValueOnce(new Error('Could not refresh settings'))
      .mockResolvedValueOnce(emptyStatus)
    renderSetting()

    const setUp = await screen.findByRole('button', { name: 'Set up' })
    await waitFor(() => expect(setUp.hasAttribute('disabled')).toBe(false))
    fireEvent.click(setUp)

    expect((await screen.findByRole('alert')).textContent).toContain('Could not refresh settings')
    expect(screen.getByLabelText('Base URL').hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Base URL').hasAttribute('disabled')).toBe(false)
    )
  })
})
