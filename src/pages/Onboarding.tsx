import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { api } from '../api/client'
import PlaidLinkButton from '../components/plaid/PlaidLinkButton'

export default function Onboarding() {
  const navigate = useNavigate()
  
  const { data: status, isLoading: isStatusLoading } = useQuery({
    queryKey: ['onboarding_status'],
    queryFn: api.onboarding.getStatus,
  })

  const [step, setStep] = useState<'link_bank' | 'analyze' | 'review'>('link_bank')
  const [suggestions, setSuggestions] = useState<any[]>([])

  useEffect(() => {
    if (status) {
      if (status.step === 'done') {
        navigate('/')
      } else {
        setStep(status.step === 'analyze' ? 'analyze' : 'link_bank')
      }
    }
  }, [status, navigate])

  const analyzeMut = useMutation({
    mutationFn: api.onboarding.analyze,
    onSuccess: (data) => {
      setSuggestions(data.suggestions)
      setStep('review')
    }
  })

  useEffect(() => {
    if (step === 'analyze') {
      analyzeMut.mutate()
    }
  }, [step])

  const approveMut = useMutation({
    mutationFn: api.onboarding.approve,
    onSuccess: () => {
      navigate('/')
    }
  })

  const handleApprove = () => {
    approveMut.mutate(suggestions)
  }

  const updateSuggestion = (index: number, key: string, value: string) => {
    const newSuggestions = [...suggestions]
    newSuggestions[index][key] = value
    setSuggestions(newSuggestions)
  }

  const removeSuggestion = (index: number) => {
    const newSuggestions = [...suggestions]
    newSuggestions.splice(index, 1)
    setSuggestions(newSuggestions)
  }

  if (isStatusLoading) {
    return <div className="loading-center"><div className="spinner" /></div>
  }

  return (
    <div style={{ maxWidth: '600px', margin: '40px auto', padding: '24px', background: 'var(--surface)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '8px' }}>Welcome to Cashflow</h1>
      <p style={{ textAlign: 'center', color: 'var(--text-subtle)', marginBottom: '32px' }}>Let's set up your financial projections automatically.</p>

      {step === 'link_bank' && (
        <div style={{ textAlign: 'center', padding: '24px', border: '1px solid var(--border)', borderRadius: '8px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🏦</div>
          <h2 style={{ marginBottom: '16px' }}>Step 1: Connect your bank</h2>
          <p style={{ color: 'var(--text-subtle)', marginBottom: '24px' }}>
            Securely link your accounts to automatically pull your recent transactions. We'll use AI to identify your recurring income and expenses.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <PlaidLinkButton 
              buttonText="Connect via Plaid"
              onSuccessCallback={() => setStep('analyze')} 
            />
          </div>
        </div>
      )}

      {step === 'analyze' && (
        <div style={{ textAlign: 'center', padding: '48px' }}>
          <div className="spinner" style={{ margin: '0 auto 24px', width: '40px', height: '40px' }} />
          <h2>Analyzing Transactions...</h2>
          <p style={{ color: 'var(--text-subtle)', marginTop: '8px' }}>
            Our AI is currently reviewing your recent transactions to identify recurring patterns...
          </p>
        </div>
      )}

      {step === 'review' && (
        <div>
          <h2 style={{ marginBottom: '16px' }}>Step 2: Review Suggestions</h2>
          <p style={{ color: 'var(--text-subtle)', marginBottom: '24px' }}>
            We've identified the following recurring transactions. You can tweak the amounts and frequencies before saving.
          </p>

          {suggestions.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '24px', color: 'var(--text-subtle)' }}>No recurring transactions detected.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '32px' }}>
              {suggestions.map((s, i) => (
                <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'center', background: 'var(--background)', padding: '12px', borderRadius: '8px' }}>
                  <input className="input" value={s.label} onChange={(e) => updateSuggestion(i, 'label', e.target.value)} style={{ flex: 2 }} />
                  <select className="input" value={s.type} onChange={(e) => updateSuggestion(i, 'type', e.target.value)} style={{ flex: 1 }}>
                    <option value="income">Income</option>
                    <option value="expense">Expense</option>
                    <option value="investment">Investment</option>
                  </select>
                  <input className="input" type="number" value={s.amount} onChange={(e) => updateSuggestion(i, 'amount', e.target.value)} style={{ flex: 1 }} />
                  <select className="input" value={s.frequency} onChange={(e) => updateSuggestion(i, 'frequency', e.target.value)} style={{ flex: 1 }}>
                    <option value="once">Once</option>
                    <option value="weekly">Weekly</option>
                    <option value="biweekly">Biweekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="annually">Annually</option>
                  </select>
                  <button className="btn btn--danger" style={{ padding: '8px' }} onClick={() => removeSuggestion(i)}>×</button>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button className="btn btn--primary" onClick={handleApprove} disabled={approveMut.isPending}>
              {approveMut.isPending ? 'Saving...' : 'Looks Good! Let\'s go'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
