import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { calendar, checkArchive, login, mergeScan, scanWindow } from './activity.mjs'
import { scanAccount } from './github.mjs'
import { renderPage } from './html.mjs'
import { render } from './render.mjs'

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
  return { owners: [...new Set(owners.map(login))], token, includePrivate }
}

function sources(env) {
  const names = (env.INPUT_ACCOUNTS || '').trim().split(/[,\s]+/).map(login)
  if (new Set(names).size !== names.length) throw new Error('Duplicate account')
  const tokens = loginMap(JSON.parse(env.INPUT_TOKENS || '{}'), names)
  const owners = loginMap(JSON.parse(env.INPUT_OWNERS || '{}'), names)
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
  const archive = JSON.parse(readFileSync(path, 'utf8'))
  if (zone && archive.timeZone !== zone) throw new Error('Archive time zone changed')
  return archive
}

async function update(archive, sources, scan, day, today, full) {
  const failed = []
  for (const source of sources) {
    const { name } = source
    const previous = Object.hasOwn(archive.accounts, name) ? archive.accounts[name] : undefined
    try {
      const result = await scan({ ...source, day, today, from: scanWindow(previous, full) })
      archive.accounts[name] = mergeScan(previous, result, today)
    } catch {
      failed.push(name)
    }
  }
  if (failed.length === sources.length) throw new Error('No accounts updated')
  return failed
}

export async function run({ cwd, env, mode = env.INPUT_MODE || 'update', now = new Date(), scan = scanAccount }) {
  if (!['update', 'full', 'render'].includes(mode)) throw new Error('Unknown mode')
  const offline = mode === 'render'
  const labels = loginMap(JSON.parse(env.INPUT_LABELS || '{}'))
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
    const failed = offline ? [] : await update(archive, sources(env), scan, day, today, mode === 'full')
    if (!offline) checkArchive(archive, today)

    const files = []
    function stage(name, data) {
      writeFileSync(join(staging, name), data, { flag: 'wx' })
      files.push(name)
    }
    const options = { today, theme: env.INPUT_THEME || 'github', labels }
    stage('all.svg', render(archive.accounts, options))
    stage('recent.svg', render(archive.accounts, { ...options, recent: true }))
    for (const [name, account] of Object.entries(archive.accounts)) {
      stage(`user-${name}.svg`, render({ [name]: account }, options))
    }
    stage('index.html', renderPage(archive, today, labels))
    // 마지막에 기록을 교체해야 중간 실패 시 이전 체크포인트에서 재시도할 수 있다.
    if (!offline) stage('activity.json', JSON.stringify(archive, null, 2) + '\n')
    for (const file of files) renameSync(join(staging, file), join(dir, file))
    return failed
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  try {
    const failed = await run({ cwd: process.cwd(), env: process.env, mode: process.argv[2] })
    if (failed.length) console.warn(`::warning::Skipped accounts (previous data retained): ${failed.join(', ')}`)
  } catch {
    console.error('Grass could not update. Check inputs, GitHub access and grass/activity.json.')
    process.exitCode = 1
  }
}
