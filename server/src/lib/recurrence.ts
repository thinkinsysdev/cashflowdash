import {
  addDays, addMonths, addYears,
  isAfter, isBefore, isEqual, parseISO,
} from 'date-fns'

export type Frequency = 'once' | 'biweekly' | 'monthly' | 'quarterly' | 'semiannually' | 'annually'
export type InstallmentInterval = 'weekly' | 'biweekly' | 'monthly'

function inRange(d: Date, from: Date, to: Date) {
  return (isEqual(d, from) || isAfter(d, from)) &&
         (isEqual(d, to)   || isBefore(d, to))
}

/** Returns all dates in [from, to] for a recurring transaction */
export function expandRecurrence(
  startDateStr: string,
  endDateStr:   string | null,
  frequency:    Frequency,
  from:         Date,
  to:           Date,
): Date[] {
  const start = parseISO(startDateStr)
  const end   = endDateStr ? parseISO(endDateStr) : null

  const dates: Date[] = []

  if (frequency === 'once') {
    if (inRange(start, from, to)) dates.push(start)
    return dates
  }

  let cur = new Date(start)

  // Advance to the first occurrence on or after `from`
  while (isBefore(cur, from)) {
    cur = advance(cur, frequency)
  }

  // Collect until past `to` or past end_date
  while (inRange(cur, from, to)) {
    if (end && isAfter(cur, end)) break
    dates.push(new Date(cur))
    cur = advance(cur, frequency)
  }

  return dates
}

function advance(d: Date, freq: Frequency): Date {
  switch (freq) {
    case 'biweekly':     return addDays(d, 14)
    case 'monthly':      return addMonths(d, 1)
    case 'quarterly':    return addMonths(d, 3)
    case 'semiannually': return addMonths(d, 6)
    case 'annually':     return addYears(d, 1)
    default:             return d
  }
}

/** Returns all installment dates for a plan */
export function expandInstallments(
  startDateStr:    string,
  numInstallments: number,
  interval:        InstallmentInterval,
  from:            Date,
  to:              Date,
): Date[] {
  const start = parseISO(startDateStr)
  const dates: Date[] = []
  let cur = new Date(start)

  for (let i = 0; i < numInstallments; i++) {
    if (isAfter(cur, to)) break
    if (!isBefore(cur, from)) {
      dates.push(new Date(cur))
    }
    if (interval === 'weekly')    cur = addDays(cur, 7)
    else if (interval === 'biweekly') cur = addDays(cur, 14)
    else cur = addMonths(cur, 1)
  }

  return dates
}
