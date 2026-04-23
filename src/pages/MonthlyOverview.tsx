import { useState } from 'react'
import { addMonths, addYears, format, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns'
import { useProjectionRange, buildDenseTimeline } from '../hooks/useProjection'
import CashflowChart from '../components/cashflow/CashflowChart'
import { formatCurrency, formatMonth, formatDate } from '../lib/formatters'

export default function MonthlyOverview() {
  const [viewMode, setViewMode] = useState<'month'|'year'>('month')
  const [offset, setOffset] = useState(0)
  
  const base = viewMode === 'month' ? addMonths(new Date(), offset) : addYears(new Date(), offset)
  const from = format(viewMode === 'month' ? startOfMonth(base) : startOfYear(base), 'yyyy-MM-dd')
  const to   = format(viewMode === 'month' ? endOfMonth(base) : endOfYear(base), 'yyyy-MM-dd')

  const { data, isLoading, isError } = useProjectionRange(from, to)

  const viewLabel = viewMode === 'month' ? formatMonth(base) : format(base, 'yyyy')
  const dense = data ? buildDenseTimeline(data.days, data.starting_balance, from, to) : []

  const totalInflow  = data?.days.reduce((s, d) => s + d.inflow,  0) ?? 0
  const totalOutflow = data?.days.reduce((s, d) => s + d.outflow, 0) ?? 0
  const endBalance   = dense.length ? dense[dense.length - 1].balance : 0
  const minBalance   = dense.length ? Math.min(...dense.map(d => d.balance)) : 0
  const minDay       = dense.length ? dense.find(d => d.balance === minBalance) : null

  return (
    <>
      <div className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Overview</h1>
          <span className="page-header__sub">Cashflow projections</span>
        </div>
        
        <div className="page-header__actions" style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <div className="theme-toggle" role="group">
            <button 
              className="theme-toggle__btn" 
              aria-pressed={viewMode === 'month'} 
              onClick={() => { setViewMode('month'); setOffset(0) }}
            >Month</button>
            <button 
              className="theme-toggle__btn" 
              aria-pressed={viewMode === 'year'} 
              onClick={() => { setViewMode('year'); setOffset(0) }}
            >Year</button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button className="chart-nav__btn" onClick={() => setOffset(o => o - 1)}>‹</button>
            <span className="chart-nav__month">{viewLabel}</span>
            <button className="chart-nav__btn" onClick={() => setOffset(o => o + 1)}>›</button>
            {offset !== 0 && (
              <button className="btn btn--ghost btn--sm" onClick={() => setOffset(0)}>Current</button>
            )}
          </div>
        </div>
      </div>

      <div className="page-body">
        {isError && (
          <div className="empty">
            <div className="empty__title">Could not load projection</div>
            <div className="empty__desc">Make sure the server is running on port 3001.</div>
          </div>
        )}

        {isLoading && (
          <div className="loading-center"><div className="spinner" /></div>
        )}

        {data && (
          <>
            {/* Stat cards */}
            <div className="overview-grid">
              <div className="stat-card">
                <div className="stat-card__label">End-of-{viewMode} balance</div>
                <div className={`stat-card__value${endBalance < (data.cushion_threshold ?? 0) ? ' stat-card__value--danger' : ''}`}>
                  {formatCurrency(endBalance)}
                </div>
                <div className="stat-card__sub">Projected on {format(viewMode === 'month' ? endOfMonth(base) : endOfYear(base), 'MMM d, yyyy')}</div>
              </div>

              <div className="stat-card">
                <div className="stat-card__label">Lowest balance</div>
                <div className={`stat-card__value${minBalance < (data.cushion_threshold ?? 0) ? ' stat-card__value--danger' : ' stat-card__value--success'}`}>
                  {formatCurrency(minBalance)}
                </div>
                <div className="stat-card__sub">{minDay ? `on ${formatDate(minDay.date)}` : '—'}</div>
              </div>

              <div className="stat-card">
                <div className="stat-card__label">Net this {viewMode}</div>
                <div className={`stat-card__value${totalInflow - totalOutflow >= 0 ? ' stat-card__value--success' : ' stat-card__value--danger'}`}>
                  {totalInflow - totalOutflow >= 0 ? '+' : ''}{formatCurrency(totalInflow - totalOutflow)}
                </div>
                <div className="stat-card__sub">
                  +{formatCurrency(totalInflow)} in · −{formatCurrency(totalOutflow)} out
                </div>
              </div>
            </div>

            {/* Chart */}
            <div className="chart-card">
              <div className="chart-card__header">
                <span className="chart-card__title">Daily balance — {viewLabel}</span>
              </div>
              <CashflowChart
                data={dense}
                cushionThreshold={data.cushion_threshold}
                height={280}
                viewMode={viewMode}
              />
              <div className="chart-legend">
                <span className="chart-legend__item">
                  <span className="chart-legend__dot" style={{ background: 'var(--chart-1)' }} />
                  balance
                </span>
                <span className="chart-legend__item">
                  <span className="chart-legend__dot" style={{ background: 'var(--chart-4)', opacity: 0.7 }} />
                  cushion threshold ({formatCurrency(data.cushion_threshold)})
                </span>
              </div>
            </div>

            {/* Days with activity */}
            {data.days.length > 0 && viewMode === 'month' && (
              <div>
                <div className="label-xs" style={{ marginBottom: 'var(--s-3)' }}>Transaction days</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-2)' }}>
                  {data.days.map(day => (
                    <div key={day.date} className="card card--pad" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--s-4)', padding: 'var(--s-3) var(--s-5)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-4)', flex: 1 }}>
                        <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', minWidth: 120 }}>
                          {formatDate(day.date)}
                        </span>
                        <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' }}>
                          {day.transactions.map((t, i) => (
                            <span key={i} className={`badge badge--${t.type === 'income' ? 'positive' : t.type === 'investment' ? 'neutral' : 'negative'}`}>
                              <span className="badge__dot" />
                              {t.label}
                            </span>
                          ))}
                        </div>
                      </div>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-sm)', fontVariantNumeric: 'tabular-nums', color: day.closing_balance < data.cushion_threshold ? 'var(--danger)' : 'var(--text)' }}>
                        {formatCurrency(day.closing_balance)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data.days.length === 0 && (
              <div className="empty">
                <div className="empty__title">No transactions this {viewMode}</div>
                <div className="empty__desc">Add recurring income or expenses in Transactions to see projections here.</div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
