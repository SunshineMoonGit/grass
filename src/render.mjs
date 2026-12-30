import { login, shiftDay, totals } from './activity.mjs'
import { weekday } from './timeline.mjs'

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

const escapeText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function recentCalendar(entries, days, start, today, summary, theme, metrics) {
  const weeks = []
  const headings = []
  const x = week => 67 + week * 14.5
  for (let day = start; day <= today; day = shiftDay(day, 1)) {
    const row = weekday(day)
    if (!weeks.length || row === 0) weeks.push({ cells: [], counts: entries.map(() => 0) })
    const week = weeks.at(-1)
    const left = x(weeks.length - 1)
    if (day.endsWith('-01') && left < 810) {
      headings.push(text(left, 143, months[Number(day.slice(5, 7)) - 1], 'muted'))
    }
    const n = days[day] ?? 0
    const level = [1, 5, 20, 50, 100].filter(limit => n >= limit).length
    week.cells.push(`<rect x="${left}" y="${154 + row * 14.5}" width="12" height="12" rx="2.6" class="c${level}"><title>${day} · ${commits(n)}</title></rect>`)
    entries.forEach(({ account }, i) => { week.counts[i] += account.days[day] ?? 0 })
  }

  const { total, active, longest } = metrics
  const sums = weeks.map(w => w.counts.reduce((a, b) => a + b, 0))
  const peak = Math.max(...sums)
  const unit = peak > 100 ? 100 : peak > 10 ? 10 : 2
  const cap = Math.max(unit, Math.ceil(peak / unit) * unit)
  const color = i => i === 0 ? '#9374e4' : i === 1 ? '#13a77b' : `hsl(${(i * 137 + 26) % 360},65%,52%)`
  const bars = weeks.map(({ counts }, week) => {
    let y = 371
    const pieces = counts.map((_, index) => {
      const i = counts.length - 1 - index
      const count = counts[i]
      if (!count) return ''
      const height = Math.round(count * 7600 / cap) / 100
      y -= height
      return `<rect x="${x(week)}" y="${y.toFixed(2)}" width="12" height="${height}" fill="${color(i)}"/>`
    })
    return `<g class="bar" style="--week:${week}"><title>Week ${week + 1} · ${commits(sums[week])}</title>${pieces.join('')}</g>`
  })
  let left = 29
  let shift = 0
  const labels = entries.map(({ label, account }, i) => {
    const value = number(stats(account.days, start, today).total)
    const width = (label.length + value.length) * 8 + 52
    if (left > 29 && left + width > 675) {
      shift += 23
      left = 29
    }
    const mark = `<rect x="${left}" y="${85 + shift}" width="10" height="10" rx="3" fill="${color(i)}"/>`
    const caption = `${escapeText(label)}<tspan dx="10" class="muted">${value}</tspan>`
    const result = mark + text(left + 17, 95 + shift, caption, 'strong')
    left += width
    return result
  })
  const green = theme === 'aqua' ? [...themes.aqua, '#075754'] : ['#bcebd5','#77dbb0','#2bbb82','#099467','#026145']
  const palette = shades => shades.map((c,i) => `.c${i+1}{fill:${c}}`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="864" height="${398 + shift}" viewBox="0 0 864 ${398 + shift}" role="img" aria-labelledby="title desc">
  <title id="title">Commit history · ${summary}</title>
  <desc id="desc">${start} to ${today}. Weekly totals by account, starting Monday.</desc>
  <style>
    text{font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;fill:#1f2e29;font-variant-numeric:tabular-nums}
    .line{stroke:#dfe7e3}.muted{fill:#62716c;font-weight:400}.small{font-size:12px}.strong{font-weight:600}
    .count{font-size:39px;font-weight:700;letter-spacing:-1.7px}.metric{font-size:18px;font-weight:600}.right{text-anchor:end}
    .c0{fill:#ebf0ed}${palette(green)}
    @media(prefers-color-scheme:dark){text{fill:#e6edf3}.muted{fill:#a1b0b9}.line{stroke:#2b343b}.c0{fill:#1d2b2d}${palette([...green].reverse())}}
    @media (prefers-reduced-motion: no-preference) {
      @keyframes reveal { from { opacity: .22 } to { opacity: 1 } }
      @keyframes rise { from { transform: scaleY(0) } to { transform: scaleY(1) } }
      .week { animation: reveal 260ms ease-out backwards; animation-delay: calc(var(--week) * 11ms) }
      .bar { transform-box: fill-box; transform-origin: center bottom; animation: rise 420ms ease-out backwards; animation-delay: calc(500ms + var(--week) * 10ms) }
    }
  </style>
  ${text(28,57,number(total),'count')}${text(39 + number(total).length * 19,57,'commits','muted strong')}
  <path class="line" d="M221 25V62 M350 25V62"/>
  ${text(245,34,'Active days','muted small')}${text(245,59,active,'metric')}
  ${text(374,34,'Longest streak','muted small')}${text(374,59,longest + (longest === 1 ? ' day' : ' days'),'metric')}
  ${text(835,46,`${dateLabel(start)} – ${dateLabel(today)}`,'muted right')}
  ${labels.join('\n  ')}
  ${text(695,95,'Less','right muted small')}${[0,1,2,3,4,5].map(i=>`<rect x="${703+15*i}" y="84" width="12" height="12" rx="2.5" class="c${i}"/>`).join('')}${text(835,95,'More','right muted small')}
  <g transform="translate(0 ${shift})">
    <path class="line" d="M28 113H836"/>
    ${headings.join('')}
    ${['Mon','Wed','Fri','Sun'].map((s,i)=>text(28,164+29*i,s,'small muted')).join('')}
    ${weeks.map(({cells},i)=>`<g class="week" style="--week:${i}">${cells.join('')}</g>`).join('\n    ')}
    ${text(28,279,'Weekly commits','strong')}
    ${[0,1,2].map(i=>`<path d="M67 ${371-38*i}H835" class="line" stroke-dasharray="${i?'3 3':'none'}"/>`+text(53,375-38*i,number(cap*i/2),'muted right small')).join('')}
    ${bars.join('\n    ')}
  </g>
</svg>\n`
}

export function render(accounts, { today, recent = false, theme = 'github', labels: aliases = new Map() }) {
  if (!Object.hasOwn(themes, theme)) throw new Error('Unknown theme')
  const colors = themes[theme]
  const days = totals(Object.values(accounts))
  const first = Number((Object.keys(days).sort()[0] ?? today).slice(0, 4))
  const last = Number(today.slice(0, 4))
  const start = recent ? shiftDay(today, -364) : `${first}-01-01`
  const metrics = stats(days, start, today)
  const { total, active, longest } = metrics
  const summary = `${commits(total)}, ${number(active)} active days, ${longest} day${longest === 1 ? '' : 's'} longest streak`
  const entries = Object.entries(accounts).map(([name, account]) => ({
    account, label: aliases.get(login(name))?.trim() ?? '@' + name,
  }))
  if (recent) return recentCalendar(entries, days, start, today, summary, theme, metrics)
  const sections = []
  const top = 190
  for (let year = last; year >= first; year--) {
    const end = year === last ? today : `${year}-12-31`
    sections.push(strip(days, `${year}-01-01`, end, year, top + sections.length * 178, first !== last))
  }

  const footer = top + sections.length * 178 - 44
  const labels = []
  let x = 32
  let y = footer + 36
  for (const { label: name, account } of entries) {
    const count = stats(account.days, start, today).total
    const label = `${name}  ·  ${number(count)}`
    const width = label.length * 8 + 24
    if (x + width > 836) {
      x = 32
      y += 24
    }
    labels.push(text(x, y, escapeText(label), 'account'))
    x += width
  }
  const height = y + 27
  const legend = [0, 1, 2, 3, 4].map(i =>
    `<rect class="c${i}" x="${719 + i * 15}" y="${footer - 10}" width="12" height="12" rx="2.5"/>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="864" height="${height}" viewBox="0 0 864 ${height}" role="img" aria-labelledby="title desc">
  <title id="title">Commit history · ${summary}</title>
  <desc id="desc">${entries.map(e => escapeText(e.label)).join(', ')} · ${start} to ${today}. Shades begin at 1, 3, 6 and 10 commits per day.</desc>
  <style>
    text { font: 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #1f292e; font-variant-numeric: tabular-nums }
    .muted { fill: #596673 }
    .heading { font-size: 17px; font-weight: 600 }
    .value { font-size: 26px; font-weight: 650; letter-spacing: -0.7px }
    .account { font: 13px ui-monospace, "DejaVu Sans Mono", monospace }
    .right { text-anchor: end }
    .divider { stroke: #e4e9ed }
    .c0 { fill: #ebeff2 }
    ${colors.map((color, i) => `.c${i + 1} { fill: ${color} }`).join('\n    ')}
    @media (prefers-color-scheme: dark) {
      text { fill: #e6edf3 }
      .muted { fill: #a4afbd }
      .divider { stroke: #30363d }
      .c0 { fill: #202831 }
      ${[...colors].reverse().map((color, i) => `.c${i + 1} { fill: ${color} }`).join('\n      ')}
    }
  </style>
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
