export function login(value) {
  if (typeof value !== 'string' || !/^(?!.*--)[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(value)) {
    throw new Error('Invalid GitHub login')
  }
  return value.toLowerCase()
}

export function calendar(timeZone) {
  const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone })
  return timestamp => formatter.format(new Date(timestamp))
}

export function shiftDay(day, offset) {
  const date = new Date(day)
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function scanWindow(previous, full = false) {
  return previous && !full ? shiftDay(previous.through, -7) : null
}

export function mergeScan(previous, { id, days }, through) {
  if (previous && previous.id !== id) throw new Error('Account identity changed')
  const merged = { ...previous?.days }
  for (const [date, count] of Object.entries(days)) {
    // 권한이 줄어도 이전에 확인한 기록은 보존한다.
    merged[date] = Math.max(merged[date] ?? 0, count)
  }
  return { id, through, days: merged }
}

export function totals(accounts) {
  const combined = {}
  for (const { days } of accounts) {
    for (const [date, count] of Object.entries(days)) {
      combined[date] = (combined[date] ?? 0) + count
    }
  }
  return combined
}

function record(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (!keys || (Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k))))
}

function validDay(day, through) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && day >= '1970-01-01' && day <= through && shiftDay(day, 0) === day
}

export function checkArchive(archive, today) {
  if (!record(archive, ['version', 'timeZone', 'accounts']) || archive.version !== 1
    || typeof archive.timeZone !== 'string' || !record(archive.accounts)) {
    throw new Error('Invalid activity archive')
  }
  calendar(archive.timeZone)
  for (const [name, entry] of Object.entries(archive.accounts)) {
    if (login(name) !== name || !record(entry, ['id', 'through', 'days'])
      || typeof entry.id !== 'string' || !entry.id || !validDay(entry.through, today) || !record(entry.days)) {
      throw new Error('Invalid account in archive')
    }
    for (const [day, count] of Object.entries(entry.days)) {
      if (!validDay(day, entry.through) || !Number.isSafeInteger(count) || count <= 0) {
        throw new Error('Invalid date or count in archive')
      }
    }
  }
}
