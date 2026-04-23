import { useQuery } from '@tanstack/react-query'
import { format, addMonths, startOfMonth, endOfMonth } from 'date-fns'
import { api, type ProjectionResponse, type DayBalance } from '../api/client'

export function useMonthProjection(monthOffset = 0) {
  const base = addMonths(new Date(), monthOffset)
  const from = format(startOfMonth(base), 'yyyy-MM-dd')
  const to = format(endOfMonth(base), 'yyyy-MM-dd')

  return {
    ...useQuery<ProjectionResponse>({
      queryKey: ['projection', from, to],
      queryFn: () => api.projection.get(from, to),
    }),
    from,
    to,
  }
}

export function useProjectionRange(from: string, to: string) {
  return useQuery<ProjectionResponse>({
    queryKey: ['projection', from, to],
    queryFn: () => api.projection.get(from, to),
    enabled: Boolean(from && to),
  })
}

/** Expand sparse day list to a dense array for charting */
export function buildDenseTimeline(
  days: DayBalance[],
  startBalance: number,
  from: string,
  to: string,
): { date: string; balance: number; inflow: number; outflow: number }[] {
  const map = new Map(days.map(d => [d.date, d]))
  const result: { date: string; balance: number; inflow: number; outflow: number }[] = []
  let running = startBalance

  const start = new Date(from + 'T00:00:00')
  const end = new Date(to + 'T00:00:00')
  const cur = new Date(start)

  while (cur <= end) {
    const key = format(cur, 'yyyy-MM-dd')
    const day = map.get(key)
    if (day) {
      running = day.closing_balance
      result.push({ date: key, balance: running, inflow: day.inflow, outflow: day.outflow })
    } else {
      result.push({ date: key, balance: running, inflow: 0, outflow: 0 })
    }
    cur.setDate(cur.getDate() + 1)
  }
  return result
}
