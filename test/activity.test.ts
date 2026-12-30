import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar, dailyCommits, checkArchive, login, mergeScan, scanWindow, totals } from '../src/domain/activity.ts'

const today = '2025-01-01'
const past = { id: 'U_a', through: '2024-12-20', days: { '2024-01-01': 3, '2024-12-19': 5 } }
const archive = { version: 1, timeZone: 'Asia/Seoul', accounts: { alice: past } }

test('canonical logins are safe as filenames and SVG labels', () => {
  assert.equal(login('Octo-Cat'), 'octo-cat')
  assert.equal(login('a'.repeat(39)), 'a'.repeat(39))
  for (const value of ['', 'a'.repeat(40), '--', 'a--b', '-a', 'a-', '../all', '<svg>', null]) {
    assert.throws(() => login(value), /login/)
  }
})

test('the calendar follows local midnight, including year boundaries', () => {
  const local = calendar('Asia/Seoul')
  assert.equal(local('2024-12-31T14:59:59Z'), '2024-12-31')
  assert.equal(local('2024-12-31T15:00:00Z'), today)
  assert.equal(calendar('America/New_York')('2025-01-01T04:59:59Z'), '2024-12-31')
  assert.throws(() => calendar('Mars/Olympus'))
  assert.throws(() => local('unexpected'))
})

test('first and full scans have no cutoff, incremental scans include missed days plus overlap', () => {
  assert.equal(scanWindow(undefined, today), null)
  assert.equal(scanWindow(past, '2024-12-21', true), null)
  assert.equal(scanWindow(past, '2024-12-31'), '2024-12-13')
  assert.equal(scanWindow(past, today), null)
})

test('a snapshot can raise counts, never add them twice or lower observed highs', () => {
  const scan = { id: 'U_a', days: { '2024-12-19': 2, '2024-12-31': 4 } }
  const result = mergeScan(past, scan, today)
  assert.deepEqual(result, { id: 'U_a', through: today, days: {
    '2024-01-01': 3, '2024-12-19': 5, '2024-12-31': 4,
  } })
  assert.deepEqual(mergeScan(result, scan, today), result)
  assert.deepEqual(mergeScan(result, { id: 'U_a', days: {} }, today), result)
  assert.equal(mergeScan(result, { id: 'U_a', days: { '2024-01-01': 6 } }, today).days['2024-01-01'], 6)
  assert.equal(mergeScan(undefined, scan, today).days['2024-12-31'], 4)
  assert.equal(Object.keys(past.days).length, 2)
  assert.throws(() => mergeScan(past, { ...scan, id: 'U_new' }, today), /identity/)
})

test('a corrupt archive is rejected before it can be rendered or overwritten', () => {
  checkArchive(archive, today)
  for (const value of [null, {}, { ...archive, version: 2 }, { ...archive, extra: 'sensitive' },
    { ...archive, accounts: [] }, { ...archive, accounts: { Alice: past } },
    { ...archive, timeZone: 'Solar' }]) {
    assert.throws(() => checkArchive(value, today))
  }
  for (const bad of [null, { ...past, id: '' }, { ...past, through: '2025-01-02' },
    { ...past, days: [] }, { ...past, days: { '2024-02-30': 1 } },
    { ...past, days: { '2024-12-21': 1 } }, { ...past, days: { '2024-02-29': -1 } },
    { ...past, days: { '2024-02-29': 1.5 } }, { ...past, days: { '2024-02-29': 0 } }]) {
    assert.throws(() => checkArchive({ ...archive, accounts: { alice: bad } }, today))
  }
})

test('sum accounts by date without double-counting active days', () => {
  assert.deepEqual(totals([past, { days: { '2024-12-19': 3, '2024-12-31': 4 } }]),
    { '2024-01-01': 3, '2024-12-19': 8, '2024-12-31': 4 })
})

test('managed usernames accept a 3–8 character enterprise suffix within 39 characters', () => {
  for (const name of ['a_123', 'a_abc12345', 'a'.repeat(35) + '_abc']) assert.equal(login(name), name)
  for (const name of ['a_ab', 'a_123456789', 'a_abc_xyz', 'a-_abc', 'a_a-b', 'a'.repeat(36) + '_abc']) {
    assert.throws(() => login(name), /login/)
  }
})

test('commit identity is local to one scan and only valid dates consume an ID', () => {
  const first = dailyCommits('2025-01-01', '2025-01-02')
  first.count('same', '2024-12-31')
  first.count('same', '2025-01-01')
  first.count('same', '2025-01-02')
  first.count('later', '2025-01-03')
  assert.deepEqual(first.days, { '2025-01-01': 1 })
  const second = dailyCommits(null, '2025-01-02')
  second.count('same', '2025-01-02')
  assert.deepEqual(second.days, { '2025-01-02': 1 })
})
