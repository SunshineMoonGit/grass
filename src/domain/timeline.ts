import type { Days } from './activity.ts'

export type Day = { date: string; weekday: number; counts: number[]; weekIndex: number; dayIndex: number }
type Calendar = { accounts: { days: Days }[]; endDate: string }

// Calendar dates are already in the archive's time zone. UTC arithmetic keeps them unchanged on other devices.
export const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7
export const total = (days: Day[], account = 0) => days.reduce((sum, day) => sum + day.counts[account], 0)

export function stats(days: Day[], account = 0) {
  let active = 0
  let best = 0
  let run = 0
  for (const day of days) {
    run = day.counts[account] ? run + 1 : 0
    if (run) active++
    best = Math.max(run, best)
  }
  return { total: total(days, account), active, best }
}

export function timeline({ accounts, endDate }: Calendar) {
  const first = accounts.flatMap(a => Object.keys(a.days)).sort()[0] ?? endDate
  const years = []
  const dayMap = new Map<string, Day>()
  for (let y = Number(endDate.slice(0, 4)); y >= Number(first.slice(0, 4)); y--) {
    const days = []
    const weeks: Day[][] = []
    const monthStarts = []
    const cursor = new Date(y + '-01-01')
    while (cursor.getUTCFullYear() === y) {
      const s = cursor.toISOString().slice(0, 10)
      if (s > endDate) break
      const w = weekday(s)
      if (!days.length || w === 0) weeks.push([])
      // Index zero represents all accounts. The remaining columns retain archive order.
      const counts = accounts.map(a => a.days[s] ?? 0)
      const n = [counts.reduce((sum, v) => sum + v, 0), ...counts]
      const day: Day = {
        date: s, weekday: w, counts: n,
        weekIndex: weeks.length - 1, dayIndex: days.length,
      }
      dayMap.set(s, day)
      days.push(day)
      weeks[weeks.length - 1].push(day)
      if (cursor.getUTCDate() === 1) monthStarts.push(day)
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
    years.push({ number: y, days, weeks, monthStarts })
  }
  return { years, dayMap }
}

export const scale = [0, 1, 5, 20, 50, 100]
export const intensity = (count: number) => scale.findLastIndex(min => count >= min)

export function weekCap(peak: number) {
  const unit = peak > 100 ? 100 : peak > 10 ? 10 : 2
  return Math.max(unit, Math.ceil(peak / unit) * unit)
}
