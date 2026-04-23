import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { useTheme } from '../hooks/useTheme'
import PlaidLinkButton from '../components/plaid/PlaidLinkButton'
import PlaidAccountsList from '../components/plaid/PlaidAccountsList'

export default function Settings() {
  const qc = useQueryClient()
  const { theme, setTheme } = useTheme()
  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: api.settings.get,
  })

  const [balance, setBalance]   = useState('')
  const [cushion, setCushion]   = useState('')
  const [saved,   setSaved]     = useState(false)

  const updateMut = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      api.settings.update(key, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] })
      qc.invalidateQueries({ queryKey: ['projection'] })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    },
  })

  const resetMut = useMutation({
    mutationFn: api.settings.reset,
    onSuccess: () => {
      qc.clear()
      window.location.href = '/' // hard refresh to clear state and redirect to onboarding if needed
    }
  })

  const handleSave = async () => {
    const b = balance || settings?.starting_balance || '0'
    const c = cushion || settings?.cushion_threshold || '500'
    await updateMut.mutateAsync({ key: 'starting_balance', value: b })
    await updateMut.mutateAsync({ key: 'cushion_threshold', value: c })
  }

  if (isLoading) return <div className="loading-center"><div className="spinner" /></div>

  return (
    <>
      <div className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Settings</h1>
        </div>
      </div>

      <div className="page-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px', alignItems: 'start' }}>
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="settings-section">
            <div className="settings-section__header">
              <div className="settings-section__title">Bank Connections</div>
              <div className="settings-section__desc">Link your external bank accounts via Plaid to securely import data.</div>
            </div>
            <div className="settings-section__body">
              <div className="settings-row">
                <div className="settings-row__info">
                  <div className="settings-row__label">Link Account</div>
                  <div className="settings-row__desc">Securely connect checking, savings, or investment accounts.</div>
                </div>
                <div className="settings-row__control" style={{ display: 'flex', flexDirection: 'column' }}>
                  <PlaidLinkButton />
                </div>
              </div>
              <div style={{ padding: '0 24px 24px 24px' }}>
                <PlaidAccountsList />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="settings-section">
            <div className="settings-section__header">
              <div className="settings-section__title">Balance & thresholds</div>
              <div className="settings-section__desc">Configure your current balance and low-balance alert threshold.</div>
            </div>
            <div className="settings-section__body">
              <div className="settings-row">
                <div className="settings-row__info">
                  <div className="settings-row__label">Starting balance</div>
                  <div className="settings-row__desc">Your current account balance. The projection starts from this number.</div>
                </div>
                <div className="settings-row__control">
                  <input
                    className="input input--mono"
                    type="number"
                    step="0.01"
                    placeholder={settings?.starting_balance ?? '0'}
                    value={balance}
                    onChange={e => setBalance(e.target.value)}
                  />
                </div>
              </div>
              <div className="settings-row">
                <div className="settings-row__info">
                  <div className="settings-row__label">Cushion threshold</div>
                  <div className="settings-row__desc">Days below this balance are flagged in red on the timeline and chart.</div>
                </div>
                <div className="settings-row__control">
                  <input
                    className="input input--mono"
                    type="number"
                    step="1"
                    placeholder={settings?.cushion_threshold ?? '500'}
                    value={cushion}
                    onChange={e => setCushion(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="settings-section">
            <div className="settings-section__header">
              <div className="settings-section__title">Appearance</div>
            </div>
            <div className="settings-section__body">
              <div className="settings-row">
                <div className="settings-row__info">
                  <div className="settings-row__label">Theme</div>
                  <div className="settings-row__desc">Choose light or dark mode.</div>
                </div>
                <div className="settings-row__control">
                  <div className="theme-toggle" role="group">
                    <button
                      className="theme-toggle__btn"
                      aria-pressed={theme === 'light'}
                      onClick={() => setTheme('light')}
                    >Light</button>
                    <button
                      className="theme-toggle__btn"
                      aria-pressed={theme === 'dark'}
                      onClick={() => setTheme('dark')}
                    >Dark</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="settings-section">
            <div className="settings-section__header">
              <div className="settings-section__title" style={{ color: 'var(--danger)' }}>Danger Zone</div>
              <div className="settings-section__desc">Irreversible actions that will clear your data.</div>
            </div>
            <div className="settings-section__body">
              <div className="settings-row">
                <div className="settings-row__info">
                  <div className="settings-row__label">Reset Application Data</div>
                  <div className="settings-row__desc">This will permanently delete all connected Plaid accounts, fetched transactions, generated projections, and installments.</div>
                </div>
                <div className="settings-row__control">
                  <button 
                    className="btn btn--danger" 
                    onClick={() => {
                      if (window.confirm('Are you absolutely sure you want to delete all your data? This cannot be undone.')) {
                        resetMut.mutate()
                      }
                    }}
                    disabled={resetMut.isPending}
                  >
                    {resetMut.isPending ? 'Resetting...' : 'Factory Reset Data'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-3)', padding: '24px', paddingTop: '0' }}>
        <button className="btn btn--primary" onClick={handleSave} disabled={updateMut.isPending}>
          {updateMut.isPending ? 'Saving…' : 'Save settings'}
        </button>
        {saved && (
          <span className="badge badge--positive">✓ Saved</span>
        )}
      </div>
    </>
  )
}
