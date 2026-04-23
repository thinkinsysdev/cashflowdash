import { useState } from 'react'
import { format, addMonths, startOfMonth, endOfMonth } from 'date-fns'
import { useProjectionRange, buildDenseTimeline } from '../hooks/useProjection'
import { formatCurrency, formatDate } from '../lib/formatters'

export default function Timeline() {
  const [offset, setOffset] = useState(0)
  const base  = addMonths(new Date(), offset)
  const from  = format(startOfMonth(base), 'yyyy-MM-dd')
  const to    = format(endOfMonth(base), 'yyyy-MM-dd')
  const today = format(new Date(), 'yyyy-MM-dd')

  const { data, isLoading } = useProjectionRange(from, to)
  const dense = data ? buildDenseTimeline(data.days, data.starting_balance, from, to) : []

  function statusClass(balance: number, threshold: number) {
    if (balance < 0) return 'timeline-day--danger'
    if (balance < threshold) return 'timeline-day--warning'
    return 'timeline-day--healthy'
  }

  const txnMap = new Map(data?.days.map(d => [d.date, d]) ?? [])

  return (
    <>
      <div className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Timeline</h1>
          <span className="page-header__sub">Day-by-day projection</span>
        </div>
        <div className="page-header__actions">
          <button className="chart-nav__btn" onClick={() => setOffset(o => o - 1)}>‹</button>
          <span className="chart-nav__month">
            {format(base, 'MMMM yyyy')}
          </span>
          <button className="chart-nav__btn" onClick={() => setOffset(o => o + 1)}>›</button>
          {offset !== 0 && (
            <button className="btn btn--ghost btn--sm" onClick={() => setOffset(0)}>Today</button>
          )}
        </div>
      </div>

      <div className="page-body">
        {isLoading && <div className="loading-center"><div className="spinner" /></div>}

        {data && (
          <div className="timeline">
            {dense.map(day => {
              const txns = txnMap.get(day.date)
              const isToday = day.date === today
              const status = statusClass(day.balance, data.cushion_threshold)

              return (
                <div key={day.date} className={`timeline-day ${status}`}>
                  <div className="timeline-day__header">
                    <div className="timeline-day__date-group">
                      <span className={`timeline-day__date${isToday ? ' timeline-day__date--today' : ''}`}>
                        {isToday ? 'Today · ' : ''}{formatDate(day.date)}
                      </span>
                      {txns && (
                        <div className="timeline-day__tags">
                          {day.inflow > 0 && (
                            <span className="badge badge--positive badge--sm">
                              <span className="badge__dot"/>+{formatCurrency(day.inflow)}
                            </span>
                          )}
                          {day.outflow > 0 && (
                            <span className="badge badge--negative badge--sm">
                              <span className="badge__dot"/>−{formatCurrency(day.outflow)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="timeline-day__balance" style={{ color: day.balance < data.cushion_threshold ? 'var(--danger)' : day.balance < data.cushion_threshold * 1.5 ? 'var(--warning)' : 'var(--text)' }}>
                      {formatCurrency(day.balance)}
                    </span>
                  </div>

                  {txns && txns.transactions.length > 0 && (
                    <div className="timeline-day__txns">
                      {txns.transactions.map((t, i) => (
                        <div key={i} className="txn-row">
                          <span className="txn-row__label">{t.label}</span>
                          <span className={`txn-row__amount txn-row__amount--${t.type === 'income' ? 'pos' : t.type === 'investment' ? 'inv' : 'neg'}`}>
                            {t.type === 'income' ? '+' : '−'}{formatCurrency(t.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
