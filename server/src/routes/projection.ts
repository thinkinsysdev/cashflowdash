import { Router } from 'express'
import { pool } from '../db'
import { addDays, addMonths, addYears, parseISO, format, isBefore, isAfter, startOfDay } from 'date-fns'

const router = Router()

interface Transaction {
  id: number
  label: string
  type: 'income' | 'expense' | 'investment'
  amount: string
  frequency: string
  start_date: string
  end_date: string | null
}

interface InstallmentPlan {
  id: number
  label: string
  total_amount: string
  num_installments: number
  interval: string
  start_date: string
}

function getOccurrences(t: Transaction, start: Date, end: Date) {
  const out: any[] = []
  const startD = parseISO(t.start_date)
  const endD = t.end_date ? parseISO(t.end_date) : null
  let d = startD

  const push = (date: Date) => {
    if (endD && isAfter(startOfDay(date), startOfDay(endD))) return false
    if (!isBefore(startOfDay(date), startOfDay(start)) && !isAfter(startOfDay(date), startOfDay(end))) {
      out.push({
        date: date,
        amount: parseFloat(t.amount),
        type: t.type,
        label: t.label,
        source: 'transaction',
        source_id: t.id
      })
    }
    return true
  }

  if (t.frequency === 'once') {
    push(startD)
    return out
  }

  let safety = 0
  while (isBefore(startOfDay(d), startOfDay(addDays(end, 1))) && safety < 800) {
    safety++
    if (!push(d)) break // Exceeded end_date

    if (t.frequency === 'weekly') d = addDays(d, 7)
    else if (t.frequency === 'biweekly') d = addDays(d, 14)
    else if (t.frequency === 'monthly') d = addMonths(d, 1)
    else if (t.frequency === 'quarterly') d = addMonths(d, 3)
    else if (t.frequency === 'semiannually') d = addMonths(d, 6)
    else if (t.frequency === 'annually') d = addYears(d, 1)
    else break
  }

  return out
}

function getInstallmentOccurrences(plan: InstallmentPlan, start: Date, end: Date) {
  const out: any[] = []
  const startD = parseISO(plan.start_date)
  const perInstallment = parseFloat(plan.total_amount) / plan.num_installments
  let d = startD

  for (let i = 0; i < plan.num_installments; i++) {
    if (!isBefore(startOfDay(d), startOfDay(start)) && !isAfter(startOfDay(d), startOfDay(end))) {
      out.push({
        date: d,
        amount: perInstallment,
        type: 'expense',
        label: `${plan.label} (${i + 1}/${plan.num_installments})`,
        source: 'installment',
        source_id: plan.id
      })
    }

    if (plan.interval === 'weekly') d = addDays(d, 7)
    else if (plan.interval === 'biweekly') d = addDays(d, 14)
    else if (plan.interval === 'monthly') d = addMonths(d, 1)
  }

  return out
}

router.get('/', async (req, res) => {
  try {
    const { from, to } = req.query
    if (!from || !to) {
      return res.status(400).json({ error: 'from and to query parameters are required' })
    }

    const start = parseISO(from as string)
    const end = parseISO(to as string)

    // 1. Fetch settings
    const settingsRes = await pool.query('SELECT key, value FROM settings')
    const settings = settingsRes.rows.reduce((acc, row) => {
      acc[row.key] = row.value
      return acc
    }, {} as Record<string, string>)

    const startingBalance = parseFloat(settings['starting_balance'] || '0')
    const cushionThreshold = parseFloat(settings['cushion_threshold'] || '0')

    // 2. Fetch transactions and installments
    const [txRes, instRes] = await Promise.all([
      pool.query('SELECT * FROM transactions'),
      pool.query('SELECT * FROM installment_plans')
    ])

    const transactions: Transaction[] = txRes.rows.map(row => ({
      ...row,
      start_date: format(row.start_date, 'yyyy-MM-dd'),
      end_date: row.end_date ? format(row.end_date, 'yyyy-MM-dd') : null
    }))

    const installments: InstallmentPlan[] = instRes.rows.map(row => ({
      ...row,
      start_date: format(row.start_date, 'yyyy-MM-dd')
    }))

    // 3. We need to project from the very beginning up to 'from' to get the opening balance for 'from'
    // But actually, we don't know the "beginning". A simpler approach is to assume the `starting_balance` 
    // applies to the current date or to assume we calculate it correctly. 
    // Wait, the prototype implies `startBal` is the balance TODAY. But in a real system, `starting_balance`
    // is a fixed point in time, or we calculate running sum. Let's assume `starting_balance` is the balance
    // exactly on the `from` date, or rather it is the *absolute* start balance before any transactions.
    // If it's absolute start, we need to calculate running sum from the earliest transaction up to `from`.
    // The prototype just takes `startBal` as a tweak parameter and uses it for the start of the month.
    // Let's calculate the balance from the earliest date in the DB up to `from`.
    
    // For simplicity and matching prototype semantics, let's treat `starting_balance` as the balance right before the `from` date.
    // However, if we change months, the balance should flow. If `from` is arbitrary, we should really calculate from the earliest transaction.
    
    // Let's find the earliest transaction date to start the projection from there.
    let earliestDate = new Date()
    transactions.forEach(t => {
      const d = parseISO(t.start_date)
      if (isBefore(d, earliestDate)) earliestDate = d
    })
    installments.forEach(i => {
      const d = parseISO(i.start_date)
      if (isBefore(d, earliestDate)) earliestDate = d
    })
    
    // We project from earliestDate up to `end`.
    const allEvents: any[] = []
    transactions.forEach(t => {
      getOccurrences(t, earliestDate, end).forEach(o => allEvents.push(o))
    })
    installments.forEach(i => {
      getInstallmentOccurrences(i, earliestDate, end).forEach(o => allEvents.push(o))
    })

    const eventsByDate = new Map<string, any[]>()
    allEvents.forEach(e => {
      const dStr = format(e.date, 'yyyy-MM-dd')
      if (!eventsByDate.has(dStr)) eventsByDate.set(dStr, [])
      eventsByDate.get(dStr)!.push(e)
    })

    const days: any[] = []
    let currentBalance = startingBalance

    // We only need to return days from `from` to `to`
    let currentDate = startOfDay(earliestDate)
    const endOfDayEnd = startOfDay(end)

    while (!isAfter(currentDate, endOfDayEnd)) {
      const dStr = format(currentDate, 'yyyy-MM-dd')
      const txns = eventsByDate.get(dStr) || []
      
      const opening_balance = currentBalance
      let inflow = 0
      let outflow = 0

      txns.forEach(t => {
        if (t.type === 'income') inflow += t.amount
        else outflow += t.amount
      })

      currentBalance = currentBalance + inflow - outflow

      // Only add to result if it's within the requested range
      if (!isBefore(currentDate, startOfDay(start))) {
        days.push({
          date: dStr,
          opening_balance,
          closing_balance: currentBalance,
          inflow,
          outflow,
          transactions: txns.map(t => ({
            label: t.label,
            type: t.type,
            amount: t.amount,
            source: t.source,
            source_id: t.source_id
          }))
        })
      }

      currentDate = addDays(currentDate, 1)
    }
    
    // If there were no transactions before `start`, we still need to populate `days` for the requested range.
    if (days.length === 0) {
        let d = startOfDay(start);
        while (!isAfter(d, startOfDay(end))) {
            const dStr = format(d, 'yyyy-MM-dd')
            days.push({
                date: dStr,
                opening_balance: currentBalance,
                closing_balance: currentBalance,
                inflow: 0,
                outflow: 0,
                transactions: []
            })
            d = addDays(d, 1)
        }
    } else {
        // We might be missing days at the beginning of the `from` range if earliestDate was after `from`
        // Let's make sure the returned array covers EXACTLY from `from` to `to`
        const finalDays: any[] = [];
        let d = startOfDay(start);
        let lastBal = startingBalance;
        
        while (!isAfter(d, startOfDay(end))) {
            const dStr = format(d, 'yyyy-MM-dd')
            const existingDay = days.find(day => day.date === dStr)
            
            if (existingDay) {
                finalDays.push(existingDay)
                lastBal = existingDay.closing_balance
            } else {
                finalDays.push({
                    date: dStr,
                    opening_balance: lastBal,
                    closing_balance: lastBal,
                    inflow: 0,
                    outflow: 0,
                    transactions: []
                })
            }
            d = addDays(d, 1)
        }
        days.length = 0
        days.push(...finalDays)
    }

    res.json({
      starting_balance: startingBalance,
      cushion_threshold: cushionThreshold,
      days
    })

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
