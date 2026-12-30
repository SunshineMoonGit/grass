import assert from 'node:assert/strict'
import test from 'node:test'
import { timeline, stats, total, intensity, weekCap } from '../src/domain/timeline.ts'

test('weekly and daily totals agree for three accounts, including a shared leap day', () => {
  const accounts: Parameters<typeof timeline>[0]['accounts'] = [
    { days: { '2024-02-29': 1, '2024-03-01': 4, '2024-12-31': 3 } },
    { days: { '2024-02-29': 3, '2025-01-01': 7 } },
    { days: { '2024-02-29': 2, '2024-03-02': 1 } },
  ]
  const { years, dayMap } = timeline({ accounts, endDate: '2025-01-02' })
  const [current, previous] = years
  assert.deepEqual(years.map(row => row.number), [2025, 2024])
  assert.equal(previous.days.length, 366)
  assert.deepEqual(dayMap.get('2024-02-29')!.counts, [6, 1, 3, 2])
  assert.deepEqual(stats(previous.days), { total: 14, active: 4, best: 3 })
  assert.deepEqual(stats(previous.days, 3), { total: 3, active: 2, best: 1 })
  const week = previous.weeks[dayMap.get('2024-02-29')!.weekIndex]
  assert.equal(week[0].date, '2024-02-26')
  assert.equal(total(week), 11)
  assert.equal(total(previous.weeks.at(-1)!), 3)
  assert.equal(total(current.weeks[0]), 7)
  assert.equal(current.days.length, 2)
  assert.equal(current.monthStarts.length, 1)
  assert.equal(dayMap.has('2025-01-03'), false)
})

test('one account with no activity still has observed dates and no invented second login', () => {
  const { years } = timeline({ accounts: [{ days: {} }], endDate: '2026-02-01' })
  assert.equal(years.length, 1)
  assert.deepEqual(years[0].days[0].counts, [0, 0])
  assert.equal(years[0].days.length, 32)
  assert.equal(years[0].days.at(-1)?.date, '2026-02-01')
  assert.deepEqual(stats(years[0].days), { total: 0, active: 0, best: 0 })
})

test('a Sunday start in a leap year needs a 54th Monday column', () => {
  const { years: [year] } = timeline({
    accounts: [{ days: { '2012-01-01': 1, '2012-12-31': 2 } }], endDate: '2012-12-31',
  })
  assert.equal(year.weeks.length, 54)
  assert.deepEqual(year.weeks[0].map(d => d.date), ['2012-01-01'])
  assert.deepEqual(year.weeks.at(-1)?.map(d => d.date), ['2012-12-31'])
})

test('HTML and recent SVG share the intensity cutoffs and weekly scale', () => {
  assert.deepEqual([0, 1, 4, 5, 19, 20, 49, 50, 99, 100].map(intensity), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5])
  assert.deepEqual([0, 10, 11, 100, 101].map(weekCap), [2, 10, 20, 100, 200])
})
