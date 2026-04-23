import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, type Transaction } from '../api/client'
import TransactionModal from '../components/cashflow/TransactionModal'
import { formatCurrency, formatDate, formatFrequency } from '../lib/formatters'

export default function Transactions() {
  const qc = useQueryClient()
  const { data: txns = [], isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: api.transactions.list,
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['transactions'] })
    .then(() => qc.invalidateQueries({ queryKey: ['projection'] }))

  const createMut = useMutation({
    mutationFn: api.transactions.create,
    onSuccess: invalidate,
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof api.transactions.update>[1] }) =>
      api.transactions.update(id, data),
    onSuccess: invalidate,
  })
  const deleteMut = useMutation({
    mutationFn: api.transactions.delete,
    onSuccess: invalidate,
  })

  const handleSave = async (data: Omit<Transaction, 'id' | 'created_at' | 'updated_at'>) => {
    if (editing) {
      await updateMut.mutateAsync({ id: editing.id, data })
    } else {
      await createMut.mutateAsync(data)
    }
  }

  const openAdd  = () => { setEditing(null); setModalOpen(true) }
  const openEdit = (t: Transaction) => { setEditing(t); setModalOpen(true) }

  const income  = txns.filter(t => t.type === 'income')
  const expense = txns.filter(t => t.type === 'expense')
  const investment = txns.filter(t => t.type === 'investment')

  return (
    <>
      <div className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Transactions</h1>
          <span className="page-header__sub">{txns.length} recurring item{txns.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="page-header__actions">
          <button className="btn btn--primary" onClick={openAdd}>+ Add</button>
        </div>
      </div>

      <div className="page-body">
        {isLoading && <div className="loading-center"><div className="spinner" /></div>}

        {!isLoading && txns.length === 0 && (
          <div className="empty">
            <div className="empty__title">No transactions yet</div>
            <div className="empty__desc">Add your income and expenses to start seeing projections.</div>
            <button className="btn btn--primary" onClick={openAdd}>Add first transaction</button>
          </div>
        )}

        {income.length > 0 && (
          <div style={{ marginBottom: 'var(--s-5)' }}>
            <div className="label-xs" style={{ marginBottom: 'var(--s-3)' }}>Income</div>
            <TxnTable rows={income} onEdit={openEdit} onDelete={id => deleteMut.mutate(id)} />
          </div>
        )}

        {expense.length > 0 && (
          <div style={{ marginBottom: 'var(--s-5)' }}>
            <div className="label-xs" style={{ marginBottom: 'var(--s-3)' }}>Expenses</div>
            <TxnTable rows={expense} onEdit={openEdit} onDelete={id => deleteMut.mutate(id)} />
          </div>
        )}

        {investment.length > 0 && (
          <div>
            <div className="label-xs" style={{ marginBottom: 'var(--s-3)' }}>Investments & Savings</div>
            <TxnTable rows={investment} onEdit={openEdit} onDelete={id => deleteMut.mutate(id)} />
          </div>
        )}
      </div>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        initial={editing}
      />
    </>
  )
}

function TxnTable({ rows, onEdit, onDelete }: {
  rows: Transaction[]
  onEdit: (t: Transaction) => void
  onDelete: (id: number) => void
}) {
  return (
    <div className="txn-table">
      <div className="txn-table__head">
        <span>Label</span>
        <span>Amount</span>
        <span>Frequency</span>
        <span>Start date</span>
        <span />
      </div>
      {rows.map(t => (
        <div key={t.id} className="txn-table__row">
          <span className="txn-table__label">{t.label}</span>
          <span className={`txn-table__amount txn-table__amount--${t.type}`}>
            {t.type === 'income' ? '+' : '−'}{formatCurrency(parseFloat(t.amount))}
          </span>
          <span>
            <span className="badge badge--neutral">{formatFrequency(t.frequency)}</span>
          </span>
          <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
            {formatDate(t.start_date)}
            {t.end_date && ` → ${formatDate(t.end_date)}`}
          </span>
          <div className="txn-table__actions">
            <button className="txn-table__action-btn" onClick={() => onEdit(t)} title="Edit">✎</button>
            <button
              className="txn-table__action-btn txn-table__action-btn--delete"
              onClick={() => { if (confirm(`Delete "${t.label}"?`)) onDelete(t.id) }}
              title="Delete"
            >✕</button>
          </div>
        </div>
      ))}
    </div>
  )
}
