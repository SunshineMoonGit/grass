import { login, shiftDay, totals } from './activity.mjs'

const themes = {
  github: ['#9be9a8', '#40c463', '#30a14e', '#216e39'],
  aqua: ['#a0ebe1', '#48cebf', '#139e99', '#06716f'],
}
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const number = value => value.toLocaleString('en-US')
const dateLabel = day => new Date(day).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})
const commits = n => `${number(n)} commit${n === 1 ? '' : 's'}`
const text = (x, y, value, style = '') => `<text x="${x}" y="${y}" class="${style}">${value}</text>`

function stats(days, start, end) {
  const dates = Object.keys(days).filter(day => day >= start && day <= end).sort()
  let total = 0
  let streak = 0
  let longest = 0
  let next
  for (const day of dates) {
    total += days[day]
    streak = day === next ? streak + 1 : 1
    longest = Math.max(longest, streak)
    next = shiftDay(day, 1)
  }
  return { total, active: dates.length, longest }
}

function strip(days, start, end, label, top, showTotals = false) {
  let subtitle = ''
  if (showTotals) {
    const { total, active } = stats(days, start, end)
    subtitle = text(830, -41, `${commits(total)}  ·  ${number(active)} active days`, 'right muted')
  }
  const offset = new Date(start).getUTCDay()
  const cells = []
  let lastMonth = -4
  let i = offset
  for (let day = start; day <= end; day = shiftDay(day, 1)) {
    const week = Math.floor(i / 7)
    const x = 76 + week * 14
    if ((day === start || day.endsWith('-01')) && week - lastMonth >= 3 && week <= 51) {
      cells.push(text(x, -10, months[Number(day.slice(5, 7)) - 1], 'muted'))
      lastMonth = week
    }
    const n = days[day] ?? 0
    const level = [1, 3, 6, 10].filter(min => n >= min).length
    cells.push(`<rect x="${x}" y="${(i % 7) * 14}" width="12" height="12" rx="2.5" class="c${level}"><title>${day} · ${commits(n)}</title></rect>`)
    i++
  }
  return `<g transform="translate(0 ${top})">
    ${text(32, -41, label, 'heading')}${subtitle}
    ${['Mon', 'Wed', 'Fri'].map((day, i) => text(32, 24 + i * 28, day, 'muted')).join('')}
    ${cells.join('\n    ')}
  </g>`
}

export function render(accounts, { today, recent = false, theme = 'github' }) {
  if (!Object.hasOwn(themes, theme)) throw new Error('Unknown theme')
  const colors = themes[theme]
  const days = totals(Object.values(accounts))
  const first = Number((Object.keys(days).sort()[0] ?? today).slice(0, 4))
  const last = Number(today.slice(0, 4))
  const start = recent ? shiftDay(today, -364) : `${first}-01-01`
  const { total, active, longest } = stats(days, start, today)
  const summary = `${commits(total)}, ${number(active)} active days, ${longest} day${longest === 1 ? '' : 's'} longest streak`
  const sections = []
  const top = 190
  if (recent) {
    sections.push(strip(days, start, today, 'Last 365 days', top))
  } else {
    for (let year = last; year >= first; year--) {
      const end = year === last ? today : `${year}-12-31`
      sections.push(strip(days, `${year}-01-01`, end, year, top + sections.length * 178, first !== last))
    }
  }

  const footer = top + sections.length * 178 - 44
  const labels = []
  let x = 32
  let y = footer + 36
  for (const [name, account] of Object.entries(accounts)) {
    const count = stats(account.days, start, today).total
    const label = `@${login(name)}  ·  ${number(count)}`
    const width = label.length * 8 + 24
    if (x + width > 836) {
      x = 32
      y += 24
    }
    labels.push(text(x, y, label, 'account'))
    x += width
  }
  const height = y + 27
  const legend = [0, 1, 2, 3, 4].map(i =>
    `<rect class="c${i}" x="${719 + i * 15}" y="${footer - 10}" width="12" height="12" rx="2.5"/>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="864" height="${height}" viewBox="0 0 864 ${height}" role="img" aria-labelledby="title desc">
  <title id="title">Commit history · ${summary}</title>
  <desc id="desc">${Object.keys(accounts).join(', ')} · ${start} to ${today}. Shades begin at 1, 3, 6 and 10 commits per day.</desc>
  <style>
    text { font: 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #1f292e; font-variant-numeric: tabular-nums }
    .frame { fill: #fff; stroke: #d8dee4 }
    .muted { fill: #596673 }
    .heading { font-size: 17px; font-weight: 600 }
    .value { font-size: 26px; font-weight: 650; letter-spacing: -0.7px }
    .account { font: 13px ui-monospace, "DejaVu Sans Mono", monospace }
    .right { text-anchor: end }
    .divider { stroke: #e4e9ed }
    .c0 { fill: #ebeff2 }
    ${colors.map((color, i) => `.c${i + 1} { fill: ${color} }`).join('\n    ')}
    @media (prefers-color-scheme: dark) {
      .frame { fill: #0d1117; stroke: #30363d }
      text { fill: #e6edf3 }
      .muted { fill: #a4afbd }
      .divider { stroke: #30363d }
      .c0 { fill: #202831 }
      ${[...colors].reverse().map((color, i) => `.c${i + 1} { fill: ${color} }`).join('\n      ')}
    }
  </style>
  <rect class="frame" x=".5" y=".5" width="863" height="${height - 1}" rx="16"/>
  <g transform="translate(32 25)">
    <rect class="c2" y="9" width="8" height="8" rx="2"/>
    <rect class="c4" x="10" y="9" width="8" height="8" rx="2"/>
    <rect class="c3" x="10" y="-1" width="8" height="8" rx="2"/>
  </g>
  ${text(61, 40, 'Commit history', 'heading')}
  ${text(830, 39, `${dateLabel(start)} – ${dateLabel(today)}`, 'right muted')}
  ${[[total, 'Commits'], [active, 'Active days'], [longest, 'Longest streak (days)']].map(([n, label], i) =>
    text(32 + 274 * i, 79, number(n), 'value') + text(32 + 274 * i, 104, label, 'muted')).join('\n  ')}
  <path class="divider" d="M32 120H832 M32 ${footer + 13}H832"/>
  ${sections.join('\n  ')}
  ${text(708, footer, 'Less', 'right muted')}${legend.join('')}${text(830, footer, 'More', 'right muted')}
  ${labels.join('\n  ')}
</svg>\n`
}
