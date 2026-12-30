import assert from 'node:assert/strict'
import test from 'node:test'
import { render } from '../src/render.mjs'

const accounts = {
  alice: { days: { '2024-01-01': 1, '2024-02-29': 4, '2024-12-31': 2, '2025-01-02': 20 } },
  bob: { days: { '2024-02-29': 2, '2025-01-01': 3 } },
}
const today = '2025-01-02'

test('stack complete calendar years with totals, merged daily counts and streaks across New Year', () => {
  const svg = render(accounts, { today })
  assert.match(svg, /<svg .*role="img"/)
  assert.match(svg, /32 commits, 5 active days, 3 days longest streak/)
  assert.match(svg, /@alice/)
  assert.match(svg, /@bob/)
  assert.equal(svg.match(/<title>\d{4}-/g).length, 368)
  assert.match(svg, /2024-02-29 · 6 commits/)
  assert.match(svg, /2024-01-01 · 1 commit</)
  assert.doesNotMatch(svg, /2025-01-03|<script|href=|foreignObject/)
  assert.ok(svg.indexOf('2025-01-01 ·') < svg.indexOf('2024-02-29 ·'))
  assert.match(svg, /prefers-color-scheme: dark/)
})

test('recent calendar includes exactly 365 dates through today and excludes older counts', () => {
  const svg = render(accounts, { today, recent: true })
  assert.equal(svg.match(/<title>\d{4}-/g).length, 365)
  assert.match(svg, /2024-01-04 · 0 commits/)
  assert.doesNotMatch(svg, /2024-01-03|2024-01-01/)
  assert.match(svg, /31 commits, 4 active days, 3 days longest streak/)
  assert.equal(svg.match(/class="week"/g).length, 53)
  assert.equal(svg.match(/class="bar"/g).length, 53)
  assert.match(svg, /prefers-reduced-motion: no-preference/)
  assert.doesNotMatch(svg, /infinite|<script|foreignObject|class="frame"/)
  assert.match(svg, /Week 53 · 25 commits/)
  assert.equal([...svg.matchAll(/Week \d+ · (\d+) commits?/g)].reduce((n,m) => n + Number(m[1]), 0), 31)
})

test('a quiet year has visible dates and finite weekly bars without animation support', () => {
  const svg = render({ alice: { days: {} } }, { today, recent: true, theme: 'aqua' })
  assert.match(svg, /#a0ebe1/)
  assert.equal(svg.match(/· 0 commits<\/title>/g).length, 365 + 53)
  assert.doesNotMatch(svg, /NaN|Infinity/)
})

test('per-login view contains only the selected account and handles no commits', () => {
  const svg = render({ alice: accounts.alice }, { today, theme: 'aqua' })
  assert.doesNotMatch(svg, /bob/)
  assert.match(svg, /27 commits, 4 active days, 1 day longest streak/)
  assert.match(svg, /@alice/)
  const empty = render({ bob: { days: {} } }, { today })
  assert.match(empty, /0 commits, 0 active days, 0 days longest streak/)
  assert.equal(empty.match(/<title>\d{4}-/g).length, 2)
  assert.throws(() => render(accounts, { today, theme: 'constructor' }), /theme/)
  assert.throws(() => render({ '<script>': accounts.alice }, { today }), /login/)
})

test('a leap year beginning on Saturday has a 54th Sunday column', () => {
  const svg = render({ alice: { days: { '2000-01-01': 1 } } }, { today: '2000-12-31' })
  assert.equal(svg.match(/<title>\d{4}-/g).length, 366)
  const [, x, y] = svg.match(/<rect x="(\d+)" y="(\d+)" [^>]+><title>2000-12-31/)
  assert.equal(Number(x), 76 + 53 * 14)
  assert.equal(Number(y), 0)
})

test('long account names wrap and every account remains visible', () => {
  const names = ['a'.repeat(39), 'b'.repeat(39), 'c'.repeat(39)]
  const svg = render(Object.fromEntries(names.map(name => [name, { days: {} }])), { today })
  const rows = Array.from(svg.matchAll(/y="(\d+)" class="account">@(\w+)/g))
  assert.deepEqual(rows.map(match => match[2]), names)
  assert.ok(new Set(rows.map(match => match[1])).size > 1)
  const recent = render(Object.fromEntries(names.map(name => [name, { days: {} }])), { today, recent: true })
  for (const name of names) assert.ok(recent.includes('@' + name))
  assert.match(recent, /height="444"/)
})

test('a high-volume week keeps known contributions when a second account falls behind', () => {
  const svg = render({
    alice: { through: today, days: { [today]: 112 } },
    bob: { through: '2025-01-01', days: {} },
  }, { today, recent: true })
  assert.match(svg, /Week 53 · 112 commits/)
  assert.match(svg, /2025-01-01 · 0 commits/)
  assert.match(svg, /2025-01-02 · 112 commits/)
})
