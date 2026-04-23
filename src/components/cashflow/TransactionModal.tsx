import { useState, useEffect } from 'react'
import { addMonths, addWeeks, addYears, addQuarters, format } from 'date-fns'
import Modal from '../ui/Modal'
import { type Transaction, type Frequency, type TransactionType } from '../../api/client'
import { formatDateFull } from '../../lib/formatters'

interface Props {
  open: boolean
  onClose: () => void
  onSave: (data: Omit<Transaction, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  initial?: Transaction | null
}

const EMPTY = {
  label: '',
  type: 'expense' as TransactionType,
  amount: '',
  frequency: 'monthly' as Frequency,
  start_date: format(new Date(), 'yyyy-MM-dd'),
  end_date: '',
  note: '',
}

function nextOccurrences(startDate: string, freq: Frequency, count = 5): string[] {
  if (!startDate) return []
  const dates: string[] = []
  let d = new Date(startDate + 'T00:00:00')
  for (let i = 0; i < count; i++) {
    dates.push(formatDateFull(d))
    if (freq === 'once') break
    if (freq === 'weekly') d = addWeeks(d, 1)
    else if (freq === 'biweekly') d = addWeeks(d, 2)
    else if (freq === 'monthly') d = addMonths(d, 1)
    else if (freq === 'quarterly') d = addQuarters(d, 1)
    else if (freq === 'semiannually') d = addMonths(d, 6)
    else if (freq === 'annually') d = addYears(d, 1)
  }
  return dates
}

export default function TransactionModal({ open, onClose, onSave, initial }: Props) {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(initial ? {
        label: initial.label,
        type: initial.type,
        amount: initial.amount,
        frequency: initial.frequency,
        start_date: initial.start_date,
        end_date: initial.end_date ?? '',
        note: initial.note ?? '',
      } : EMPTY)
    }
  }, [open, initial])

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSave = async () => {
    if (!form.label.trim() || !form.amount || !form.start_date) return
    setSaving(true)
    try {
      await onSave({
        label: form.label.trim(),
        type: form.type,
        amount: form.amount,
        frequency: form.frequency,
        start_date: form.start_date,
        end_date: form.end_date || null,
        note: form.note.trim() || null,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const previews = nextOccurrences(form.start_date, form.frequency)

  return (
    <Modal
      open={open}
      title={initial ? 'Edit transaction' : 'Add transaction'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save transaction'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        {/* Label */}
        <div className="field">
          <label className="field__label">Label</label>
          <input
            className="input"
            placeholder="e.g. Rent, Salary, Netflix"
            value={form.label}
            onChange={e => set('label', e.target.value)}
            autoFocus
          />
        </div>

        {/* Type + Amount */}
        <div className="form-row">
          <div className="field">
            <label className="field__label">Type</label>
            <select className="input" value={form.type} onChange={e => set('type', e.target.value)}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
              <option value="investment">Investment / Savings</option>
            </select>
          </div>
          <div className="field">
            <label className="field__label">Amount ($)</label>
            <input
              className="input input--mono"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.amount}
              onChange={e => set('amount', e.target.value)}
            />
          </div>
        </div>

        {/* Frequency + Start date */}
        <div className="form-row">
          <div className="field">
            <label className="field__label">Frequency</label>
            <select className="input" value={form.frequency} onChange={e => set('frequency', e.target.value)}>
              <option value="once">One-time</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Bi-weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="semiannually">Semi-annually</option>
              <option value="annually">Annually</option>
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

        {/* End date (not for once) */}
        {form.frequency !== 'once' && (
          <div className="field">
            <label className="field__label">End date <span style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>(optional — leave blank for indefinite)</span></label>
            <input
              className="input"
              type="date"
              value={form.end_date}
              onChange={e => set('end_date', e.target.value)}
            />
          </div>
        )}

        {/* Note */}
        <div className="field">
          <label className="field__label">Note <span style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>(optional)</span></label>
          <input
            className="input"
            placeholder="Any context..."
            value={form.note}
            onChange={e => set('note', e.target.value)}
          />
        </div>

        {/* Occurrences preview */}
        {previews.length > 0 && (
          <div className="field">
            <span className="field__label">Next occurrences</span>
            <div className="preview-dates">
              {previews.map((d, i) => (
                <span key={i} className="preview-date">{d}</span>
              ))}
              {form.frequency !== 'once' && <span className="preview-date">…</span>}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
