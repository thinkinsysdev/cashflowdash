import { useState } from 'react'
import { format, addMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, isSameMonth } from 'date-fns'
import { useProjectionRange, buildDenseTimeline } from '../hooks/useProjection'
import { formatCurrency } from '../lib/formatters'

export default function Timeline() {
  const [offset, setOffset] = useState(0)
  const base  = addMonths(new Date(), offset)
  
  // Fetch a full grid (start of first week to end of last week)
  const calStart = startOfWeek(startOfMonth(base))
  const calEnd = endOfWeek(endOfMonth(base))
  
  const from  = format(calStart, 'yyyy-MM-dd')
  const to    = format(calEnd, 'yyyy-MM-dd')
  const today = format(new Date(), 'yyyy-MM-dd')

  const { data, isLoading } = useProjectionRange(from, to)
  const dense = data ? buildDenseTimeline(data.days, data.starting_balance, from, to) : []
  const txnMap = new Map(data?.days.map(d => [d.date, d]) ?? [])

  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const selectedTxns = selectedDate ? txnMap.get(selectedDate) : null
  const selectedDay = selectedDate ? dense.find(d => d.date === selectedDate) : null

  function statusClass(balance: number, threshold: number) {
    if (balance < 0) return 'timeline-day--danger'
    if (balance < threshold) return 'timeline-day--warning'
    return 'timeline-day--healthy'
  }

  return (
    <>
      <div className="page-header">
        <div className="page-header__left">
          <h1 className="page-header__title">Calendar View</h1>
          <span className="page-header__sub">Daily cashflow grid</span>
        </div>
        <div className="page-header__actions">
          <button className="chart-nav__btn" onClick={() => setOffset(o => o - 1)}>‹</button>
          <span className="chart-nav__month">{format(base, 'MMMM yyyy')}</span>
          <button className="chart-nav__btn" onClick={() => setOffset(o => o + 1)}>›</button>
          {offset !== 0 && (
            <button className="btn btn--ghost btn--sm" onClick={() => setOffset(0)}>Today</button>
          )}
        </div>
      </div>

      <div className="page-body">
        {isLoading && <div className="loading-center"><div className="spinner" /></div>}

        {data && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1px', background: 'var(--border)', border: '1px solid var(--border)', borderRadius: '12px', overflow: 'hidden' }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} style={{ background: 'var(--surface)', padding: '12px', textAlign: 'center', fontWeight: 600, fontSize: '13px', color: 'var(--text-subtle)' }}>
                {day}
              </div>
            ))}
            
            {dense.map(day => {
              const txns = txnMap.get(day.date)
              const hasTxns = txns && txns.transactions.length > 0
              const isCurrentMonth = isSameMonth(new Date(day.date + 'T12:00:00'), base)
              const isToday = day.date === today
              const status = statusClass(day.balance, data.cushion_threshold)

              return (
                <div 
                  key={day.date} 
                  style={{ 
                    background: isToday ? 'var(--background)' : 'var(--surface)', 
                    padding: '8px', 
                    minHeight: '120px', 
                    opacity: isCurrentMonth ? 1 : 0.4,
                    display: 'flex', flexDirection: 'column', gap: '8px',
                    cursor: hasTxns ? 'pointer' : 'default',
                    transition: 'background 0.2s',
                    borderTop: isToday ? '2px solid var(--primary)' : 'none'
                  }}
                  onClick={() => hasTxns && setSelectedDate(day.date)}
                  onMouseOver={(e) => hasTxns && (e.currentTarget.style.background = 'var(--background)')}
                  onMouseOut={(e) => hasTxns && (e.currentTarget.style.background = isToday ? 'var(--background)' : 'var(--surface)')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <span style={{ fontWeight: isToday ? 700 : 500, color: isToday ? 'var(--primary)' : 'var(--text)', fontSize: '14px' }}>
                      {format(new Date(day.date + 'T12:00:00'), 'd')}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: status === 'timeline-day--danger' ? 'var(--danger)' : status === 'timeline-day--warning' ? 'var(--warning)' : 'var(--text-subtle)' }}>
                      {formatCurrency(day.balance)}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto', flex: 1 }}>
                    {hasTxns && txns.transactions.slice(0, 3).map((t, i) => (
                      <div key={i} style={{ 
                        fontSize: '11px', 
                        padding: '4px 6px', 
                        background: 'var(--border)', 
                        borderRadius: '4px', 
                        whiteSpace: 'nowrap', 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis',
                        color: 'var(--text)'
                      }}>
                        <span style={{ color: t.type === 'income' ? 'var(--positive)' : 'var(--negative)', marginRight: '4px', fontWeight: 'bold' }}>
                          {t.type === 'income' ? '+' : '-'}
                        </span>
                        {t.label}
                      </div>
                    ))}
                    {hasTxns && txns.transactions.length > 3 && (
                      <div style={{ fontSize: '11px', color: 'var(--text-subtle)', textAlign: 'center', marginTop: 'auto' }}>
                        +{txns.transactions.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Daily Detail Modal */}
      {selectedDate && selectedTxns && selectedDay && (
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}
          onClick={() => setSelectedDate(null)}
        >
          <div 
            style={{ background: 'var(--surface)', padding: '24px', borderRadius: '12px', width: '400px', maxWidth: '90vw', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h2 style={{ fontSize: '18px', margin: 0 }}>{format(new Date(selectedDate + 'T12:00:00'), 'MMMM d, yyyy')}</h2>
                <div style={{ color: 'var(--text-subtle)', fontSize: '14px', marginTop: '4px' }}>Ending Balance: <strong style={{ color: 'var(--text)' }}>{formatCurrency(selectedDay.balance)}</strong></div>
              </div>
              <button className="btn btn--ghost" style={{ padding: '4px 8px' }} onClick={() => setSelectedDate(null)}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {selectedTxns.transactions.map((t, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: 'var(--background)', borderRadius: '8px' }}>
                  <span style={{ fontWeight: 500 }}>{t.label}</span>
                  <span style={{ fontWeight: 'bold', color: t.type === 'income' ? 'var(--positive)' : 'var(--text)' }}>
                    {t.type === 'income' ? '+' : '−'}{formatCurrency(t.amount)}
                  </span>
                </div>
              ))}
            </div>
            
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
              <div style={{ textAlign: 'center', flex: 1 }}>
                <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Total In</div>
                <div style={{ color: 'var(--positive)', fontWeight: 'bold' }}>{formatCurrency(selectedDay.inflow)}</div>
              </div>
              <div style={{ width: '1px', background: 'var(--border)' }} />
              <div style={{ textAlign: 'center', flex: 1 }}>
                <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Total Out</div>
                <div style={{ color: 'var(--negative)', fontWeight: 'bold' }}>{formatCurrency(selectedDay.outflow)}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
