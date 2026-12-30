import { appendFileSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { calendar, checkArchive, login, mergeScan, scanWindow } from './activity.mjs'
import { scanAccount, ScanFailure } from './github.mjs'
import { renderPage } from './html.mjs'
import { render } from './render.mjs'

function parseUniqueJson(raw) {
  // JSON.parse keeps only the last duplicate. Count keys before and after parsing.
  let keys = 0
  const parsed = JSON.parse(raw, (_, value) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) keys += Object.keys(value).length
    return value
  })
  const outsideStrings = raw.replace(/"(?:[^"\\]|\\.)*"/g, '')
  if (outsideStrings.split(':').length - 1 !== keys) throw new Error('Duplicate JSON key')
  return parsed
}

function loginMap(fields, names) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw new Error('Expected a JSON object')
  const options = new Map()
  for (const [key, value] of Object.entries(fields)) {
    const name = login(key)
    if ((names && !names.includes(name)) || options.has(name)) throw new Error('Unexpected account setting')
    options.set(name, value)
  }
  return options
}

function access(owners, token, includePrivate) {
  if (typeof token !== 'string' || !token.trim()) throw new Error('Missing GitHub token')
  if (!Array.isArray(owners) || !owners.length) throw new Error('Missing repository owner')
  const names = owners.map(login)
  if (new Set(names).size !== names.length) throw new Error('Duplicate repository owner')
  return { owners: names, token, includePrivate }
}

function sources(env) {
  const names = (env.INPUT_ACCOUNTS || '').trim().split(/[,\s]+/).map(login)
  if (new Set(names).size !== names.length) throw new Error('Duplicate account')
  const tokens = loginMap(parseUniqueJson(env.INPUT_TOKENS || '{}'), names)
  const owners = loginMap(parseUniqueJson(env.INPUT_OWNERS || '{}'), names)
  return names.map(name => {
    const includePrivate = tokens.has(name)
    const token = includePrivate ? tokens.get(name) : env.INPUT_TOKEN || env.GH_TOKEN
    if (includePrivate && typeof token === 'object') {
      const byOwner = loginMap(token)
      if (!byOwner.size || owners.has(name)) throw new Error('Specify repository owners once')
      return { name, grants: Array.from(byOwner, ([owner, key]) => access([owner], key, true)) }
    }
    const list = owners.has(name) ? owners.get(name) : [name]
    return { name, grants: [access(list, token, includePrivate)] }
  })
}

function loadArchive(path, zone, offline) {
  const file = lstatSync(path, { throwIfNoEntry: false })
  if (!file) {
    if (offline) throw new Error('No archive to render')
    return { version: 1, timeZone: zone || 'Asia/Seoul', accounts: {} }
  }
  if (!file.isFile()) throw new Error('Expected a regular file')
  const archive = parseUniqueJson(readFileSync(path, 'utf8'))
  if (zone && archive.timeZone !== zone) throw new Error('Archive time zone changed')
  return archive
}

async function update(archive, sources, scan, day, today, full, warn) {
  const accounts = archive.accounts
  const names = new Map(Object.entries(accounts).map(([name, entry]) => [entry.id, name]))
  const failed = []
  for (const source of sources) {
    const { name } = source
    const previous = Object.hasOwn(accounts, name) ? accounts[name] : undefined
    let result
    try {
      result = await scan({ ...source, day, today, from: scanWindow(previous, today, full), repoSet: previous?.repoSet })
      if (previous && previous.id !== result.id) throw new ScanFailure('Account identity changed. Check the login.')
    } catch (error) {
      failed.push(name)
      const hint = error instanceof ScanFailure ? error.message : 'Incomplete scan. Check access and retry.'
      const checkpoint = previous ? 'last success ' + previous.through : 'no previous scan'
      warn(`${name} (${checkpoint}): ${hint}`)
      continue
    }
    const old = names.get(result.id)
    const renamed = old && old !== name
    if (renamed && sources.some(s => s.name === old)) {
      throw new ScanFailure('Duplicate account identity. Keep only the current login.')
    }
    accounts[name] = mergeScan(renamed ? accounts[old] : previous, result, today)
    if (renamed) {
      delete accounts[old]
      warn('Login changed. Update the per-account image link and remove the obsolete SVG.')
    }
    names.set(result.id, name)
  }
  if (failed.length === sources.length) throw new Error('No accounts updated')
  return failed
}

export async function run({ cwd, env, mode = env.INPUT_MODE || 'update', now = new Date(), scan = scanAccount, warn = () => {} }) {
  if (!['update', 'full', 'render'].includes(mode)) throw new Error('Unknown mode')
  const offline = mode === 'render'
  const labels = loginMap(parseUniqueJson(env.INPUT_LABELS || '{}'))
  for (const label of labels.values()) {
    if (typeof label !== 'string' || !label.trim()) throw new Error('Invalid account label')
  }
  const dir = join(cwd, 'grass')
  mkdirSync(dir, { recursive: true })
  if (!lstatSync(dir).isDirectory()) throw new Error('Expected an output directory')
  const staging = join(dir, '.update')
  mkdirSync(staging, { mode: 0o700 })
  try {
    const archive = loadArchive(join(dir, 'activity.json'), env.INPUT_TIMEZONE, offline)
    const day = calendar(archive.timeZone)
    const today = day(now)
    checkArchive(archive, today)
    const failed = offline ? [] : await update(archive, sources(env), scan, day, today, mode === 'full', warn)
    if (!offline) checkArchive(archive, today)

    const files = []
    function stage(name, data) {
      writeFileSync(join(staging, name), data, { flag: 'wx' })
      files.push(name)
    }
    const endDate = Object.values(archive.accounts).map(a => a.through).sort().at(-1) ?? today
    const options = { today: endDate, theme: env.INPUT_THEME || 'github', labels }
    stage('all.svg', render(archive.accounts, options))
    stage('recent.svg', render(archive.accounts, { ...options, recent: true }))
    for (const [name, account] of Object.entries(archive.accounts)) {
      stage(`user-${name}.svg`, render({ [name]: account }, { ...options, today: account.through }))
    }
    stage('index.html', renderPage(archive, endDate, labels))
    // 마지막에 기록을 교체해야 중간 실패 시 이전 체크포인트에서 재시도할 수 있다.
    if (!offline) stage('activity.json', JSON.stringify(archive, null, 2) + '\n')
    for (const file of files) renameSync(join(staging, file), join(dir, file))
    return failed
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const warnings = []
  function warn(message) {
    console.warn('::warning::' + message)
    warnings.push('- ' + message)
  }
  try {
    const failed = await run({
      cwd: process.cwd(), env: process.env, mode: process.argv[2],
      warn,
    })
    if (process.env.GITHUB_STATE) {
      try {
        appendFileSync(process.env.GITHUB_STATE, 'complete=' + (failed.length === 0) + '\n')
      } catch {
        warn('Could not record update status. Check the saved files and rerun the job.')
      }
    }
    if (failed.length) console.warn(`::warning::Skipped accounts (previous data retained): ${failed.join(', ')}`)
  } catch (error) {
    console.error(error instanceof ScanFailure ? error.message
      : 'Grass could not update. Check account names, JSON inputs, Actions secrets and grass/activity.json.')
    process.exitCode = 1
  } finally {
    const summary = process.env.GITHUB_STEP_SUMMARY
    if (summary && warnings.length) {
      try {
        appendFileSync(summary, ['## Grass · Update warnings', '', ...warnings, ''].join('\n'))
      } catch {
        console.warn('::warning::Could not save the Grass summary. See the warnings in this step.')
      }
    }
  }
}
