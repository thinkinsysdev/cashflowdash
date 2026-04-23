import { useState, useEffect } from 'react'
import { addWeeks, addMonths, format } from 'date-fns'
import Modal from '../ui/Modal'
import { type InstallmentPlan, type InstallmentInterval } from '../../api/client'
import { formatCurrency, formatDateFull } from '../../lib/formatters'

interface Props {
  open: boolean
  onClose: () => void
  onSave: (data: Omit<InstallmentPlan, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  initial?: InstallmentPlan | null
}

const EMPTY = {
  label: '',
  total_amount: '',
  num_installments: '12',
  interval: 'monthly' as InstallmentInterval,
  start_date: format(new Date(), 'yyyy-MM-dd'),
  note: '',
}

function installmentDates(start: string, count: number, interval: InstallmentInterval): string[] {
  if (!start || count < 1) return []
  const dates: string[] = []
  let d = new Date(start + 'T00:00:00')
  for (let i = 0; i < Math.min(count, 6); i++) {
    dates.push(formatDateFull(d))
    if (interval === 'weekly') d = addWeeks(d, 1)
    else if (interval === 'biweekly') d = addWeeks(d, 2)
    else d = addMonths(d, 1)
  }
  return dates
}

export default function InstallmentModal({ open, onClose, onSave, initial }: Props) {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(initial ? {
        label: initial.label,
        total_amount: initial.total_amount,
        num_installments: String(initial.num_installments),
        interval: initial.interval,
        start_date: initial.start_date,
        note: initial.note ?? '',
      } : EMPTY)
    }
  }, [open, initial])

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSave = async () => {
    const n = parseInt(form.num_installments)
    if (!form.label.trim() || !form.total_amount || !form.start_date || n < 2) return
    setSaving(true)
    try {
      await onSave({
        label: form.label.trim(),
        total_amount: form.total_amount,
        num_installments: n,
        interval: form.interval,
        start_date: form.start_date,
        note: form.note.trim() || null,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const n = parseInt(form.num_installments) || 0
  const eachAmt = n > 0 && form.total_amount ? parseFloat(form.total_amount) / n : 0
  const previews = installmentDates(form.start_date, n, form.interval)

  return (
    <Modal
      open={open}
      title={initial ? 'Edit installment plan' : 'Add installment plan'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save plan'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <div className="field">
          <label className="field__label">Label</label>
          <input
            className="input"
            placeholder="e.g. Tax bill, Annual insurance"
            value={form.label}
            onChange={e => set('label', e.target.value)}
            autoFocus
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label className="field__label">Total amount ($)</label>
            <input
              className="input input--mono"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.total_amount}
              onChange={e => set('total_amount', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">Number of installments</label>
            <input
              className="input input--mono"
              type="number"
              min="2"
              max="120"
              value={form.num_installments}
              onChange={e => set('num_installments', e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label className="field__label">Payment interval</label>
            <select className="input" value={form.interval} onChange={e => set('interval', e.target.value)}>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Bi-weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div className="field">
            <label className="field__label">Start date</label>
            <input
              className="input"
              type="date"
              value={form.start_date}
              onChange={e => set('start_date', e.target.value)}
            />
          </div>
        </div>

        {eachAmt > 0 && (
          <div style={{
            background: 'var(--primary-soft)',
            color: 'var(--primary-ink)',
            borderRadius: 'var(--r-input)',
            padding: '10px 14px',
            fontSize: 'var(--fs-sm)',
            fontFamily: 'var(--font-mono)',
          }}>
            {formatCurrency(eachAmt)} per installment × {n} payments
          </div>
        )}

        <div className="field">
          <label className="field__label">Note <span style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>(optional)</span></label>
          <input
            className="input"
            placeholder="Any context..."
            value={form.note}
            onChange={e => set('note', e.target.value)}
          />
        </div>

        {previews.length > 0 && (
          <div className="field">
            <span className="field__label">First {previews.length} payments</span>
            <div className="preview-dates">
              {previews.map((d, i) => <span key={i} className="preview-date">{d}</span>)}
              {n > 6 && <span className="preview-date">…</span>}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
