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

export interface PlaidAccount {
  id: number
  item_id: number
  account_id: string
  name: string
  official_name: string | null
  type: string
  subtype: string | null
  mask: string | null
  current_balance: string | null
  available_balance: string | null
  iso_currency_code: string | null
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
    update: (id: number, data: Omit<InstallmentPlan, 'id' | 'created_at' | 'updated_at'>) =>
      req<InstallmentPlan>(`/installments/${id}`, { method: 'PUT', ...json(data) }),
    delete: (id: number) => req<void>(`/installments/${id}`, { method: 'DELETE' }),
  },
  plaid: {
    createLinkToken: () => req<{ link_token: string }>('/plaid/create_link_token', { method: 'POST' }),
    setAccessToken: (public_token: string) => req<{ success: boolean; item_id: string }>('/plaid/set_access_token', { method: 'POST', ...json({ public_token }) }),
    syncAccounts: () => req<{ success: boolean }>('/plaid/sync_accounts', { method: 'POST' }),
    getAccounts: () => req<PlaidAccount[]>('/plaid/accounts'),
  },
  onboarding: {
    getStatus: () => req<{ needsOnboarding: boolean; step: 'link_bank' | 'analyze' | 'done' }>('/onboarding/status'),
    analyze: () => req<{ suggestions: Array<{ label: string; type: string; amount: string; frequency: string; start_date: string }> }>('/onboarding/analyze', { method: 'POST' }),
    approve: (transactions: any[]) => req<{ success: boolean }>('/onboarding/approve', { method: 'POST', ...json({ transactions }) }),
  },
  projection: {
    get: (from: string, to: string) =>
      req<ProjectionResponse>(`/projection?from=${from}&to=${to}`),
  },
  settings: {
    get: () => req<Record<string, string>>('/settings'),
    update: (key: string, value: string) =>
      req('/settings', { method: 'PUT', ...json({ key, value }) }),
    reset: () => req<{ success: boolean }>('/settings/reset', { method: 'POST' }),
  },
}
