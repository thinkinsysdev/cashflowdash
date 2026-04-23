export type TransactionType = 'income' | 'expense' | 'investment'
export type Frequency = 'once' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'semiannually' | 'annually'
export type InstallmentInterval = 'weekly' | 'biweekly' | 'monthly'

export interface Transaction {
  id: number
  label: string
  type: TransactionType
  amount: string
  frequency: Frequency
  start_date: string
  end_date: string | null
  note: string | null
  created_at: string
  updated_at: string
}

export interface InstallmentPlan {
  id: number
  label: string
  total_amount: string
  num_installments: number
  interval: InstallmentInterval
  start_date: string
  note: string | null
  created_at: string
  updated_at: string
}

export interface DayTransaction {
  label: string
  type: TransactionType
  amount: number
  source: 'transaction' | 'installment'
  source_id: number
}

export interface DayBalance {
  date: string
  opening_balance: number
  closing_balance: number
  inflow: number
  outflow: number
  transactions: DayTransaction[]
}

export interface ProjectionResponse {
  starting_balance: number
  cushion_threshold: number
  days: DayBalance[]
}

export interface AppSettings {
  starting_balance: string
  cushion_threshold: string
}

const BASE = '/api'

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${BASE}${path}`, init)
  if (!r.ok) {
    const msg = await r.text().catch(() => r.statusText)
    throw new Error(`${init?.method ?? 'GET'} ${path}: ${r.status} ${msg}`)
  }
  if (r.status === 204) return undefined as T
  return r.json()
}

const json = (body: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  transactions: {
    list: () => req<Transaction[]>('/transactions'),
    create: (data: Omit<Transaction, 'id' | 'created_at' | 'updated_at'>) =>
      req<Transaction>('/transactions', { method: 'POST', ...json(data) }),
    update: (id: number, data: Partial<Omit<Transaction, 'id' | 'created_at' | 'updated_at'>>) =>
      req<Transaction>(`/transactions/${id}`, { method: 'PUT', ...json(data) }),
    delete: (id: number) =>
      req<void>(`/transactions/${id}`, { method: 'DELETE' }),
  },
  installments: {
    list: () => req<InstallmentPlan[]>('/installments'),
    create: (data: Omit<InstallmentPlan, 'id' | 'created_at' | 'updated_at'>) =>
      req<InstallmentPlan>('/installments', { method: 'POST', ...json(data) }),
    update: (id: number, data: Partial<Omit<InstallmentPlan, 'id' | 'created_at' | 'updated_at'>>) =>
      req<InstallmentPlan>(`/installments/${id}`, { method: 'PUT', ...json(data) }),
    delete: (id: number) =>
      req<void>(`/installments/${id}`, { method: 'DELETE' }),
  },
  projection: {
    get: (from: string, to: string) =>
      req<ProjectionResponse>(`/projection?from=${from}&to=${to}`),
  },
  settings: {
    get: () => req<AppSettings>('/settings'),
    update: (key: string, value: string) =>
      req<void>(`/settings/${key}`, { method: 'PUT', ...json({ value }) }),
  },
}
