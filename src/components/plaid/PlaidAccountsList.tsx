import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { formatCurrency } from '../../lib/formatters'

export default function PlaidAccountsList() {
  const qc = useQueryClient()
  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['plaid_accounts'],
    queryFn: api.plaid.getAccounts,
  })

  const syncMut = useMutation({
    mutationFn: api.plaid.syncAccounts,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plaid_accounts'] })
    }
  })

  if (isLoading) return <div className="loading-center" style={{ padding: '20px' }}><div className="spinner" /></div>

  if (accounts.length === 0) {
    return (
      <div style={{ color: 'var(--text-subtle)', fontSize: '14px', marginTop: '8px' }}>
        No bank accounts linked yet.
      </div>
    )
  }

  return (
    <div style={{ marginTop: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600 }}>Linked Accounts</h3>
        <button 
          className="btn btn--ghost" 
          onClick={() => syncMut.mutate()} 
          disabled={syncMut.isPending}
          style={{ padding: '4px 8px', fontSize: '12px' }}
        >
          {syncMut.isPending ? 'Syncing...' : '↻ Sync Balances'}
        </button>
      </div>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {accounts.map(acc => (
          <div key={acc.account_id} style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 500, fontSize: '14px' }}>{acc.name} {acc.mask ? `(**** ${acc.mask})` : ''}</span>
              <span style={{ color: 'var(--text-subtle)', fontSize: '12px', textTransform: 'capitalize' }}>
                {acc.subtype} • {acc.type}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '15px' }}>
                {formatCurrency(parseFloat(acc.current_balance || '0'))}
              </span>
              <span style={{ color: 'var(--text-subtle)', fontSize: '11px' }}>Current Balance</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
