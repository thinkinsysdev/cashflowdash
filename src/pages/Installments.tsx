import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, type InstallmentPlan } from '../api/client'
import InstallmentModal from '../components/cashflow/InstallmentModal'
import { formatCurrency, formatDate, formatInterval } from '../lib/formatters'

export default function Installments() {
  const qc = useQueryClient()
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['installments'],
    queryFn: api.installments.list,
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<InstallmentPlan | null>(null)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['installments'] })
    .then(() => qc.invalidateQueries({ queryKey: ['projection'] }))

  const createMut = useMutation({ mutationFn: api.installments.create, onSuccess: invalidate })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof api.installments.update>[1] }) =>
      api.installments.update(id, data),
    onSuccess: invalidate,
  })
  const deleteMut = useMutation({ mutationFn: api.installments.delete, onSuccess: invalidate })

  const handleSave = async (data: Omit<InstallmentPlan, 'id' | 'created_at' | 'updated_at'>) => {
    if (editing) {
      await updateMut.mutateAsync({ id: editing.id, data })
    } else {
      await createMut.mutateAsync(data)
    }
  }

  const openAdd  = () => { setEditing(null); setModalOpen(true) }
  const openEdit = (p: InstallmentPlan) => { setEditing(p); setModalOpen(true) }

  return (
    <>
      <div className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Installments</h1>
          <span className="page-header__sub">Split a lump sum into equal payments</span>
        </div>
        <div className="page-header__actions">
          <button className="btn btn--primary" onClick={openAdd}>+ Add plan</button>
        </div>
      </div>

      <div className="page-body">
        {isLoading && <div className="loading-center"><div className="spinner" /></div>}

        {!isLoading && plans.length === 0 && (
          <div className="empty">
            <div className="empty__title">No installment plans</div>
            <div className="empty__desc">Break a tax bill, annual fee, or any lump sum into smaller periodic payments.</div>
            <button className="btn btn--primary" onClick={openAdd}>Create first plan</button>
          </div>
        )}

        {plans.length > 0 && (
          <div className="install-table">
            <div className="install-table__head">
              <span>Label</span>
              <span>Total</span>
              <span>Each</span>
              <span>Count</span>
              <span>Start</span>
              <span />
            </div>
            {plans.map(p => (
              <div key={p.id} className="install-table__row">
                <span style={{ fontWeight: 500 }}>{p.label}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(parseFloat(p.total_amount))}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', color: 'var(--danger)' }}>
                  −{formatCurrency(parseFloat(p.total_amount) / p.num_installments)}
                </span>
                <span>
                  <span className="badge badge--neutral">{p.num_installments}× {formatInterval(p.interval)}</span>
                </span>
                <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
                  {formatDate(p.start_date)}
                </span>
                <div className="install-table__actions">
                  <button className="txn-table__action-btn" onClick={() => openEdit(p)} title="Edit">✎</button>
                  <button
                    className="txn-table__action-btn txn-table__action-btn--delete"
                    onClick={() => { if (confirm(`Delete "${p.label}"?`)) deleteMut.mutate(p.id) }}
                    title="Delete"
                  >✕</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <InstallmentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        initial={editing}
      />
    </>
  )
}
