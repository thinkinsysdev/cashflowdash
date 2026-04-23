import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer,
  type TooltipProps,
} from 'recharts'
import { format, parseISO } from 'date-fns'
import { formatCurrency } from '../../lib/formatters'

interface DataPoint {
  date: string
  balance: number
  inflow: number
  outflow: number
}

interface Props {
  data: DataPoint[]
  cushionThreshold: number
  height?: number
  viewMode?: 'month' | 'year'
}

function CustomTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload as DataPoint
  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--r-card)',
      boxShadow: 'var(--shadow-tooltip)',
      padding: '10px 14px',
      fontSize: 'var(--fs-xs)',
      fontFamily: 'var(--font-mono)',
      minWidth: 160,
    }}>
      <div style={{ color: 'var(--text-subtle)', marginBottom: 6 }}>
        {format(parseISO(label as string), 'EEE, MMM d')}
      </div>
      <div style={{ color: 'var(--text)', fontWeight: 600, fontSize: 'var(--fs-sm)', marginBottom: 4 }}>
        {formatCurrency(d.balance)}
      </div>
      {d.inflow > 0 && (
        <div style={{ color: 'var(--chart-3)' }}>+{formatCurrency(d.inflow)}</div>
      )}
      {d.outflow > 0 && (
        <div style={{ color: 'var(--chart-2)' }}>−{formatCurrency(d.outflow)}</div>
      )}
    </div>
  )
}

export default function CashflowChart({ data, cushionThreshold, height = 260, viewMode = 'month' }: Props) {
  const minBalance = Math.min(...data.map(d => d.balance))
  const maxBalance = Math.max(...data.map(d => d.balance))
  const yMin = Math.min(minBalance * 0.9, cushionThreshold * 0.8)
  const yMax = maxBalance * 1.05

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="balanceGrad" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%"  stopColor="var(--chart-1)" stopOpacity={0.3} />
            <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        <CartesianGrid
          strokeDasharray="3 3"
          stroke="var(--border)"
          vertical={false}
        />

        <XAxis
          dataKey="date"
          tickFormatter={d => format(parseISO(d as string), viewMode === 'year' ? 'MMM' : 'd')}
          tick={{ fontFamily: 'var(--font-mono)', fontSize: 10, fill: 'var(--text-subtle)' }}
          axisLine={false}
          tickLine={false}
          interval={viewMode === 'year' ? 30 : "preserveStartEnd"}
        />

        <YAxis
          tickFormatter={v => `$${Math.round((v as number) / 1000)}k`}
          tick={{ fontFamily: 'var(--font-mono)', fontSize: 10, fill: 'var(--text-subtle)' }}
          axisLine={false}
          tickLine={false}
          domain={[yMin, yMax]}
          width={42}
        />

        <Tooltip content={<CustomTooltip />} />

        <ReferenceLine
          y={cushionThreshold}
          stroke="var(--chart-4)"
          strokeDasharray="4 4"
          strokeWidth={1.5}
          label={{
            value: 'cushion',
            position: 'insideTopRight',
            fontFamily: 'var(--font-mono)',
            fontSize: 9,
            fill: 'var(--chart-4)',
          }}
        />

        <Area
          type="monotone"
          dataKey="balance"
          stroke="var(--chart-1)"
          strokeWidth={2}
          fill="url(#balanceGrad)"
          dot={false}
          activeDot={{ r: 4, fill: 'var(--chart-1)', strokeWidth: 0 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
