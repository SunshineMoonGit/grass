import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'
import { run } from '../src/main.ts'
import { scanAccount, type Send } from '../src/adapter/github.ts'
import type { Archive, Scan } from '../src/domain/activity.ts'
import type { PageData } from '../src/adapter/html.ts'

type ScanInput = Parameters<typeof scanAccount>[0]

const now = new Date('2025-01-01T15:00:00Z')
const env = { INPUT_ACCOUNTS: 'Alice\nBOB', INPUT_TOKEN: 'public-test' }
const snapshot = (name: string): Scan => ({ id: `U_${name}`, days: { '2025-01-01': 3 } })
const scan = async ({ name }: ScanInput) => snapshot(name)

function workspace(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'grass-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const dir = join(cwd, 'grass')
  const read = (file: string) => readFileSync(join(dir, file), 'utf8')
  const archive = (): Archive => JSON.parse(read('activity.json'))
  const update = (options: Partial<Parameters<typeof run>[0]> = {}) => run({ cwd, env, now, scan, ...options })
  return { cwd, dir, read, archive, update }
}

test('CLI and Action inputs select isolated credentials, write only daily snapshots and create separate views', async t => {
  const { dir, read, archive, update } = workspace(t)
  const calls: ScanInput[] = []
  const failed = await update({
    env: { ...env, INPUT_TOKENS: '{"Bob":"secret-test"}', INPUT_OWNERS: '{"bob":["Example-Org"]}' },
    scan: async options => { calls.push(options); return snapshot(options.name) },
  })
  assert.deepEqual(failed, [])
  assert.deepEqual(calls.map(({ name, grants: [g], from }) => [name, g.owners, g.token, g.includePrivate, from]), [
    ['alice', ['alice'], 'public-test', false, null], ['bob', ['example-org'], 'secret-test', true, null],
  ])
  assert.deepEqual(readdirSync(dir).sort(), ['activity.json', 'all.svg', 'index.html', 'recent.svg', 'user-alice.svg', 'user-bob.svg'])
  assert.deepEqual(archive(), { version: 1, timeZone: 'Asia/Seoul', accounts: {
    alice: { ...snapshot('alice'), through: '2025-01-02' }, bob: { ...snapshot('bob'), through: '2025-01-02' },
  } })
  for (const file of readdirSync(dir)) assert.doesNotMatch(read(file), /test|example-org/i)
  const page = read('index.html')
  assert.doesNotMatch(page, /alice|bob|<script[^>]*\bsrc=|fetch\(/i)
  assert.match(page, /^<!doctype html>/i)
  const script = page.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1]
  assert.ok(script)
  assert.doesNotMatch(script, /\bimport\b/)
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: script })
  assert.match(page, /일별 잔디와 주간 커밋/)
  assert.doesNotMatch(page, /<nav\b|스카이라인|계정 비교|연도별 기록/)
  assert.deepEqual(pageData(page), {
    timeZone: 'Asia/Seoul', endDate: '2025-01-02', accounts: [
      { label: 'Account 1', through: '2025-01-02', days: { '2025-01-01': 3 } },
      { label: 'Account 2', through: '2025-01-02', days: { '2025-01-01': 3 } },
    ],
  })
  assert.match(read('all.svg'), /2025-01-01 · 6 commits/)
  assert.doesNotMatch(read('user-bob.svg'), /alice/)
  assert.match(read('user-alice.svg'), /2025-01-01 · 3 commits/)
  const before = read('activity.json')
  await update()
  assert.equal(read('activity.json'), before)
})

function pageData(page: string): PageData {
  const [, json] = page.match(/<script id="data" type="application\/json">(.+?)<\/script>/)!
  return JSON.parse(json)
}

test('calendar labels follow the login across reordered inputs without publishing the login', async t => {
  const { update, read } = workspace(t)
  const INPUT_LABELS = JSON.stringify({ BOB: 'Work Account', alice: 'Personal Account' })
  await update({ env: { ...env, INPUT_LABELS }, scan: async ({ name }) => ({
    id: 'U_' + name, days: { '2025-01-01': name === 'alice' ? 5 : 8 },
  }) })
  const original = read('activity.json')
  const page = read('index.html')
  assert.doesNotMatch(page, /alice|bob/i)
  assert.deepEqual(pageData(page).accounts.map(a => [a.label, a.days['2025-01-01']]), [
    ['Personal Account', 5], ['Work Account', 8],
  ])
  await update({ env: { INPUT_LABELS, INPUT_ACCOUNTS: 'bob alice' }, mode: 'render' })
  assert.equal(read('index.html'), page)
  assert.equal(read('activity.json'), original)
  for (const path of ['all.svg', 'recent.svg', 'user-alice.svg', 'user-bob.svg']) {
    assert.doesNotMatch(read(path), /alice|bob/i)
    assert.match(read(path), /Personal Account|Work Account/)
  }
  assert.match(read('recent.svg'), /Personal Account/)
  assert.match(read('recent.svg'), /Work Account/)
})

test('malformed labels cannot replace saved output or run a scan', async t => {
  const { update, read } = workspace(t)
  await update()
  const before = read('index.html')
  let scans = 0
  for (const INPUT_LABELS of ['bad', '{"alice":" "}', '{"alice":3}', '{"alice":"ok","ALICE":"other"}']) {
    await assert.rejects(update({ env: { ...env, INPUT_LABELS }, scan: async () => { scans++; throw Error('unexpected scan') } }))
  }
  assert.equal(scans, 0)
  assert.equal(read('index.html'), before)
})

test('an HTML-looking label stays text in the page payload', async t => {
  const { update, read } = workspace(t)
  const label = '</script><img src=x onerror=alert(1)>'
  await update({ env: { ...env, INPUT_LABELS: JSON.stringify({ bob: label }) } })
  const page = read('index.html')
  assert.doesNotMatch(page, /<img src=x/)
  for (const file of ['recent.svg', 'all.svg', 'user-bob.svg']) {
    assert.doesNotMatch(read(file), /<img src=x|<\/script>/)
    assert.match(read(file), /&lt;img src=x/)
  }
  assert.deepEqual(pageData(page).accounts.map(a => a.label), ['Account 1', label])
})

test('an empty offline archive renders without a fake account or a network request', async t => {
  const { dir, update, read } = workspace(t)
  mkdirSync(dir)
  const empty = JSON.stringify({ version: 1, timeZone: 'UTC', accounts: {} })
  writeFileSync(join(dir, 'activity.json'), empty)
  await update({ mode: 'render', env: {} })
  assert.deepEqual(pageData(read('index.html')), { accounts: [], endDate: '2025-01-01', timeZone: 'UTC' })
  assert.equal(read('activity.json'), empty)
})

test('offline calendar stops at the last scan and keeps all saved accounts', async t => {
  const { dir, update, read } = workspace(t)
  await update({ env: { ...env, INPUT_ACCOUNTS: 'alice bob carol' }, mode: 'full' })
  const original = read('activity.json')
  const page = read('index.html')
  assert.deepEqual(pageData(page).accounts.map(account => account.label), ['Account 1', 'Account 2', 'Account 3'])
  rmSync(join(dir, 'index.html'))
  await update({ env: {}, mode: 'render', now: new Date('2025-05-01'), scan: async () => assert.fail('unexpected scan') })
  assert.equal(read('index.html'), page)
  assert.equal(read('activity.json'), original)
})

test('a blocked HTML destination keeps the previous checkpoint and permits a retry', async t => {
  const { dir, update, read } = workspace(t)
  await update()
  const before = read('activity.json')
  const path = join(dir, 'index.html')
  rmSync(path)
  mkdirSync(path)
  const options = { now: new Date('2025-02-15') }
  await assert.rejects(update(options))
  assert.equal(read('activity.json'), before)
  assert.ok(!existsSync(join(dir, '.update')))
  rmSync(path, { recursive: true })
  await update(options)
  assert.equal(pageData(read('index.html')).endDate, '2025-02-15')
})

test('partial failure preserves last success, a retry catches up and inactive accounts stay visible', async t => {
  const { update, archive, read } = workspace(t)
  await update()
  const before = archive().accounts
  const failed = await update({ now: new Date('2025-02-01'), scan: async ({ name }) => {
    if (name === 'alice') throw new Error('secret-test')
    return { id: 'U_bob', days: { '2025-01-10': 2 } }
  } })
  assert.deepEqual(failed, ['alice'])
  assert.deepEqual(archive().accounts.alice, before.alice)
  assert.equal(archive().accounts.bob.through, '2025-02-01')
  assert.deepEqual(pageData(read('index.html')).accounts.map(a => a.through), ['2025-01-02', '2025-02-01'])
  const requests: ScanInput[] = []
  await update({ env: { INPUT_ACCOUNTS: 'Alice', GH_TOKEN: 'test' }, now: new Date('2025-02-05'),
    scan: async options => { requests.push(options); return snapshot(options.name) } })
  assert.equal(requests.length, 1)
  assert.equal(requests[0].from, null)
  assert.equal(archive().accounts.alice.through, '2025-02-05')
  assert.equal(archive().accounts.bob.days['2025-01-10'], 2)
  assert.match(read('all.svg'), /@bob/)
  const cutoffs: (string | null)[] = []
  await update({ mode: 'full', now: new Date('2025-02-06'),
    scan: async options => { cutoffs.push(options.from); return snapshot(options.name) } })
  assert.deepEqual(cutoffs, [null, null])
})

test('one login can use a fine-grained token per owner without mixing pages, identities or counts', async t => {
  const { update, archive, read } = workspace(t)
  const calls: string[][] = []
  const settings = {
    INPUT_ACCOUNTS: 'alice',
    INPUT_TOKENS: '{"Alice":{"Alice":"personal-test","Example-Org":"org-test"}}',
  }
  const page = (nodes: unknown, cursor: string | null = null) => ({ nodes, pageInfo: { hasNextPage: !!cursor, endCursor: cursor } })
  const commit = (id: string) => ({ oid: id.repeat(40), authoredDate: '2025-01-01T00:00:00Z' })
  const send: Send = async (_, request) => {
    const { variables } = JSON.parse(request.body)
    const token = request.headers.authorization
    calls.push([token, variables.owner || variables.head || 'identity'])
    if (variables.login) {
      return Response.json({ data: { viewer: { login: 'alice' }, user: { login: 'alice', id: 'U_alice' } } })
    }
    if (variables.head) return Response.json({ data: { node: { history: page([commit('b')]) } } })
    const org = variables.owner === 'example-org'
    const target = { id: 'org-head', history: page([commit('a')], org ? 'next' : null) }
    const repositories = page([{ id: 'R_' + variables.owner, defaultBranchRef: { target } }])
    return Response.json({ data: { repositoryOwner: { repositories } } })
  }
  await update({ env: settings, scan: options => scanAccount(options, send) })
  assert.deepEqual(calls, [
    ['Bearer personal-test', 'identity'], ['Bearer personal-test', 'alice'],
    ['Bearer org-test', 'identity'], ['Bearer org-test', 'example-org'], ['Bearer org-test', 'org-head'],
  ])
  assert.deepEqual(archive().accounts.alice.days, { '2025-01-01': 2 })
  assert.doesNotMatch(read('activity.json') + read('all.svg') + read('index.html'), /org-test|personal-test|example-org/)
})

test('an invalid second identity discards the whole account and preserves its last good scan', async t => {
  const { update, archive } = workspace(t)
  await update()
  const previous = archive().accounts.alice
  const calls: string[] = []
  const result = await update({
    now: new Date('2025-01-06'),
    env: { ...env, INPUT_TOKENS: '{"alice":{"alice":"first","example":"wrong"}}' },
    scan: async options => {
      if (options.name === 'bob') return snapshot('bob')
      return scanAccount(options, async (_, request) => {
        const { variables } = JSON.parse(request.body)
        calls.push(variables.owner || 'identity')
        if (variables.login) {
          const login = request.headers.authorization === 'Bearer first' ? 'alice' : 'mallory'
          return Response.json({ data: { viewer: { login }, user: { login: 'alice', id: 'U_alice' } } })
        }
        const repositories = { nodes: [], pageInfo: { hasNextPage: false } }
        return Response.json({ data: { repositoryOwner: { repositories } } })
      })
    },
  })
  assert.deepEqual(calls, ['identity', 'alice', 'identity'])
  assert.deepEqual(result, ['alice'])
  assert.deepEqual(archive().accounts.alice, previous)
  assert.equal(archive().accounts.bob.through, '2025-01-06')
})

test('no successful accounts, time zone drift and write failures preserve the state file', async t => {
  const { dir, update, read } = workspace(t)
  await update()
  const original = read('activity.json')
  await assert.rejects(update({ scan: async () => { throw new Error('private input') } }), /No accounts/)
  await assert.rejects(update({ env: { ...env, INPUT_TIMEZONE: 'UTC' } }), /time zone/)
  rmSync(join(dir, 'recent.svg'))
  mkdirSync(join(dir, 'recent.svg'))
  await assert.rejects(update({ now: new Date('2025-02-02') }))
  assert.equal(read('activity.json'), original)
  assert.ok(!existsSync(join(dir, '.update')))
  writeFileSync(join(dir, 'activity.json'), 'bad json')
  await assert.rejects(update())
  assert.equal(read('activity.json'), 'bad json')
})

test('reject invalid, ambiguous and unsafe inputs before fetching or publishing', async t => {
  const { dir, update } = workspace(t)
  const calls: ScanInput[] = []
  for (const input of [{ INPUT_ACCOUNTS: '' }, { INPUT_ACCOUNTS: 'a A' }, { INPUT_ACCOUNTS: 'a/../b' },
    { INPUT_TOKENS: 'invalid' }, { INPUT_TOKENS: '[]' }, { INPUT_TOKENS: '{"alice":false}' },
    { INPUT_TOKENS: '{"ALICE":"one","alice":"two"}' }, { INPUT_TOKENS: '{"other":"secret"}' },
    { INPUT_TOKENS: '{"alice":{}}' }, { INPUT_TOKENS: '{"alice":null}' },
    { INPUT_TOKENS: '{"alice":{"org":""}}' }, { INPUT_TOKENS: '{"alice":{"org":{}}}' },
    { INPUT_TOKENS: '{"alice":{"org":"secret","Org":"second"}}' },
    { INPUT_TOKENS: '{"alice":{"org":"secret"}}', INPUT_OWNERS: '{"alice":["another"]}' },
    { INPUT_OWNERS: '{"alice":[]}' }, { INPUT_OWNERS: '{"alice":"Example"}' },
    { INPUT_MODE: 'delete' }, { INPUT_TIMEZONE: 'Not/AZone' }]) {
    await assert.rejects(update({ env: { ...env, ...input }, scan: async opt => { calls.push(opt); throw Error('unexpected scan') } }))
  }
  assert.deepEqual(calls, [])
  await assert.rejects(update({ env: { INPUT_ACCOUNTS: 'alice' } }))
  await assert.rejects(update({ env: {}, mode: 'render' }))
  assert.equal(existsSync(join(dir, 'activity.json')), false)
})

test('do not follow state symlinks or take over another writer’s staging directory', async t => {
  const { cwd, dir, update } = workspace(t)
  symlinkSync(cwd, dir)
  await assert.rejects(update())
  rmSync(dir)
  mkdirSync(dir)
  mkdirSync(join(dir, '.update'))
  await assert.rejects(update())
  assert.ok(existsSync(join(dir, '.update')))
  rmSync(join(dir, '.update'), { recursive: true })
  symlinkSync(join(cwd, 'unrelated'), join(dir, 'activity.json'))
  await assert.rejects(update())
  assert.ok(!existsSync(join(cwd, 'unrelated')))
})

test('offline CLI uses existing time zone and never prints invalid input or token contents', async t => {
  const { cwd, read, update } = workspace(t)
  await update({ env: { ...env, INPUT_TIMEZONE: 'UTC' } })
  const original = read('activity.json')
  const main = resolve('dist/src/main.js')
  execFileSync(process.execPath, [main, 'render'], { cwd, env: { INPUT_THEME: 'aqua' } })
  assert.equal(read('activity.json'), original)
  assert.match(read('recent.svg'), /#a0ebe1/)
  assert.equal(pageData(read('index.html')).timeZone, 'UTC')
  const result = spawnSync(process.execPath, [main], {
    cwd, env: { ...env, INPUT_TOKENS: 'token-not-json' }, encoding: 'utf8',
  })
  assert.equal(result.status, 1)
  assert.doesNotMatch(result.stdout + result.stderr, /token-not-json|public-test/)
})

test('Action entry point warns safely when only one account can be read', t => {
  const { cwd, archive } = workspace(t)
  const summary = join(cwd, 'summary.md')
  const mock = `globalThis.fetch = async (_, { body }) => {
    const { variables } = JSON.parse(body)
    if (variables.login === 'alice') return Response.json({ errors: [{ message: 'private-body' }] })
    if (variables.login === 'bob') return Response.json({ data: { user: { login: 'bob', id: 'U_bob' } } })
    return Response.json({ data: { repositoryOwner: { repositories: {
      nodes: [], pageInfo: { hasNextPage: false },
    } } } })
  }`
  const invoke = (state?: string) => spawnSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(mock), resolve('dist/src/main.js'),
  ], { cwd, env: { ...env, GITHUB_STEP_SUMMARY: summary, GITHUB_STATE: state }, encoding: 'utf8' })
  const result = invoke(join(cwd, 'state'))
  assert.equal(result.status, 0)
  assert.doesNotMatch(result.stderr, /ExperimentalWarning/)
  assert.ok(readFileSync('action.yml', 'utf8').includes('main: dist/src/main.js'))
  assert.match(result.stderr, /::warning::.*alice/)
  assert.doesNotMatch(result.stdout + result.stderr, /private-body|public-test/)
  assert.deepEqual(Object.keys(archive().accounts), ['bob'])
  assert.equal(readFileSync(join(cwd, 'state'), 'utf8'), 'complete=false\n')
  const post = resolve('dist/src/post.js')
  assert.ok(readFileSync('action.yml', 'utf8').includes('post: dist/src/post.js'))
  assert.equal(spawnSync(process.execPath, [post], { cwd, env: {} }).status, 1)
  const failure = spawnSync(process.execPath, [post], { cwd, env: { STATE_complete: 'false' }, encoding: 'utf8' })
  assert.equal(failure.status, 1)
  assert.match(failure.stderr, /::error::/)
  const report = readFileSync(summary, 'utf8')
  assert.match(report, /alice.*no previous scan/)
  assert.doesNotMatch(report, /private-body|public-test/)
  assert.equal(invoke(undefined).status, 0)
  assert.equal(invoke(cwd).status, 0)
  const state = join(cwd, 'retry')
  const retry = spawnSync(process.execPath, [resolve('dist/src/main.js'), 'render'], { cwd, env: { GITHUB_STATE: state } })
  assert.equal(retry.status, 0)
  assert.equal(readFileSync(state, 'utf8'), 'complete=true\n')
  assert.equal(spawnSync(process.execPath, [post], { cwd, env: { STATE_complete: 'true' } }).status, 0)
})

test('the same GitHub ID moves to a new login without doubling or losing history', async t => {
  const { update, archive, read } = workspace(t)
  await update()
  const renamed = { ...env, INPUT_ACCOUNTS: 'newname bob' }
  const scan = async ({ name }: ScanInput) => name === 'bob' ? snapshot(name) : { id: 'U_alice', days: { '2025-01-02': 1 } }
  await update({ env: renamed, scan })
  assert.deepEqual(Object.keys(archive().accounts).sort(), ['bob', 'newname'])
  assert.deepEqual(archive().accounts.newname.days, { '2025-01-01': 3, '2025-01-02': 1 })
  assert.match(read('all.svg'), /7 commits,/)
  const before = read('activity.json')
  await assert.rejects(update({ env: { ...env, INPUT_ACCOUNTS: 'newname duplicate' }, scan }), /identity/i)
  assert.equal(read('activity.json'), before)
})

test('account failures stay out of published files and offline rendering uses the saved dates', async t => {
  const { update, read } = workspace(t)
  await update()
  const scan = async ({ name }: ScanInput) => {
    if (name !== 'bob') throw Error('sensitive')
    return snapshot(name)
  }
  await update({ scan, env: { ...env, INPUT_ACCOUNTS: 'alice bob carol' }, now: new Date('2025-01-05') })
  for (const file of ['all.svg', 'recent.svg', 'index.html', 'user-alice.svg', 'activity.json']) {
    assert.doesNotMatch(read(file), /Partial|skipped|sensitive|갱신 실패|c98115|Not scanned|through 2025/)
  }
  assert.doesNotMatch(read('user-alice.svg'), /2025-01-03/)
  assert.match(read('user-alice.svg'), /2025-01-02/)
  const saved = read('recent.svg')
  await update({ mode: 'render', env: {}, now: new Date('2025-10-01') })
  assert.equal(read('recent.svg'), saved)
  await update({ now: new Date('2025-01-06') })
  assert.doesNotMatch(read('recent.svg'), /accounts skipped|2025-01-03 · Partial/)
})

test('unknown archive metadata or duplicate identities cannot be rendered', async t => {
  const { update, dir, archive } = workspace(t)
  await update()
  const original = archive()
  for (const extra of [{ id: 'U_bob' }, { repoSet: 'token' }]) {
    const data = structuredClone(original)
    Object.assign(data.accounts.alice, extra)
    writeFileSync(join(dir, 'activity.json'), JSON.stringify(data))
    await assert.rejects(update({ mode: 'render' }))
  }
})

test('legacy archives upgrade only after success and never store a repository ID', async t => {
  const { update, archive, read } = workspace(t)
  await update()
  const one = { ...env, INPUT_ACCOUNTS: 'alice' }
  const calls: (string | null)[] = []
  const scan = (options: ScanInput) => scanAccount(options, async (_, request) => {
    const { variables } = JSON.parse(request.body)
    if (variables.login) return Response.json({ data: { user: { login: 'alice', id: 'U_alice' } } })
    calls.push(variables.since)
    const repositories = { nodes: [{ id: 'private-repo-id', defaultBranchRef: null }], pageInfo: { hasNextPage: false } }
    return Response.json({ data: { repositoryOwner: { repositories } } })
  })
  await update({ env: one, scan })
  assert.match(archive().accounts.alice.repoSet ?? '', /^[a-f0-9]{64}$/)
  assert.doesNotMatch(read('activity.json'), /private-repo-id/)
  const before = read('activity.json')
  const warnings: string[] = []
  await assert.rejects(update({ env: one, scan: async () => snapshot('stranger'), warn: m => warnings.push(m) }), /No accounts/)
  assert.match(warnings[0], /identity changed/)
  assert.equal(read('activity.json'), before)
  await update({ env: one, scan })
  await update({ env: one, scan, mode: 'full' })
  assert.deepEqual(calls, [null, '2024-12-25T00:00:00Z', null])
})

test('a concurrent run cannot overwrite an active scan or leave a stale checkpoint', async t => {
  const { update, read } = workspace(t)
  await update()
  const before = read('activity.json')
  await update({ scan: async ({ name }) => {
    await assert.rejects(update({ mode: 'full' }), { code: 'EEXIST' })
    assert.equal(read('activity.json'), before)
    return snapshot(name)
  } })
  await update()
  assert.equal(read('activity.json'), before)
})

test('Actions reports conflicting logins without exposing the shared ID or replacing the archive', t => {
  const { cwd, dir } = workspace(t)
  const mock = `globalThis.fetch = async (_, { body }) => {
    const { login } = JSON.parse(body).variables
    const data = login ? { user: { login, id: 'same-internal-id' } }
      : { repositoryOwner: { repositories: { nodes: [], pageInfo: { hasNextPage: false } } } }
    return Response.json({ data })
  }`
  const result = spawnSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(mock), resolve('dist/src/main.js'),
  ], { cwd, env, encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Duplicate account identity/)
  assert.doesNotMatch(result.stderr, /same-internal-id|public-test/)
  assert.ok(!existsSync(join(dir, 'activity.json')))
})

test('all accounts failing reports the last checkpoint and recovery hints even if summary writing fails', async t => {
  const { cwd, read, update } = workspace(t)
  await update()
  const before = read('activity.json')
  const mock = 'globalThis.fetch = async () => new Response("private-body", {status:401})'
  for (const target of [join(cwd, 'summary.md'), cwd]) {
    const result = spawnSync(process.execPath, [
      '--import', 'data:text/javascript,' + encodeURIComponent(mock), resolve('dist/src/main.js'),
    ], { cwd, env: { ...env, GITHUB_STEP_SUMMARY: target }, encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.equal(read('activity.json'), before)
    const output = target === cwd ? result.stderr : readFileSync(target, 'utf8')
    assert.match(output, /alice.*2025-01-02.*expired/)
    assert.match(output, /bob.*2025-01-02.*expired/)
    assert.doesNotMatch(output, /private-body|public-test/)
  }
})

test('managed login survives private identity validation, archive reload and SVG naming', async t => {
  const { update, read, archive } = workspace(t)
  const login = 'Mona-Cat_Octo'
  const settings = { INPUT_ACCOUNTS: login, INPUT_TOKENS: '{"mona-cat_octo":"private-test"}' }
  await update({ env: settings, scan: options => scanAccount(options, async (_, request) => {
    const { variables } = JSON.parse(request.body)
    assert.equal(variables.login ?? variables.owner, 'mona-cat_octo')
    return Response.json({ data: variables.login ? { user: { login, id: 'U' }, viewer: { login } }
      : { repositoryOwner: { repositories: { nodes: [], pageInfo: { hasNextPage: false } } } } })
  }) })
  await update({ mode: 'render' })
  assert.equal(archive().accounts['mona-cat_octo'].id, 'U')
  assert.match(read('user-mona-cat_octo.svg'), /@mona-cat_octo/)
})

test('duplicate settings fail before scanning, including nested and escaped keys', async t => {
  const { update, read } = workspace(t)
  await update({ env: { ...env, INPUT_LABELS: JSON.stringify({ alice: '":" {}', bob: '":" {}' }),
    INPUT_TOKENS: '{"alice":{"org":"x"},"bob":{"org":"y"}}' } })
  const before = read('activity.json')
  let scans = 0
  for (const input of [
    { INPUT_LABELS: '{"alice":"A","alice":"B"}' },
    { INPUT_OWNERS: '{"alice":["a"],"alice":["b"]}' },
    { INPUT_TOKENS: '{"bob":"one","bob":"two"}' },
    { INPUT_TOKENS: '{"alice":{"org":"one","org":"two"}}' },
    { INPUT_TOKENS: String.raw`{"alice":{"org":"one","\u006frg":"two"}}` },
  ]) {
    await assert.rejects(update({ env: { ...env, ...input }, scan: async () => { scans++; throw Error('unexpected scan') } }), /Duplicate/)
  }
  assert.equal(scans, 0)
  assert.equal(read('activity.json'), before)
})

test('a late merge is recovered on the first successful scan of a new local month', async t => {
  const { update, archive } = workspace(t)
  const calls: (string | null)[] = []
  const refresh = (date: string, failed = false) => update({ now: new Date(date), env: { ...env, INPUT_ACCOUNTS: 'alice' },
    scan: options => scanAccount(options, async (_, request) => {
      const { variables } = JSON.parse(request.body)
      if (variables.login) return Response.json({ data: { user: { login: 'alice', id: 'U' } } })
      calls.push(variables.since)
      if (failed) return new Response('', { status: 403 })
      const nodes = calls.length === 1 ? [] : [{ oid: 'a'.repeat(40), authoredDate: '2025-03-01T00:00:00Z' }]
      const page = (nodes: unknown) => ({ nodes, pageInfo: { hasNextPage: false } })
      const target = { id: 'head', history: page(nodes) }
      const repositories = page([{ id: 'repo', defaultBranchRef: { target } }])
      return Response.json({ data: { repositoryOwner: { repositories } } })
    }) })
  await refresh('2025-03-20')
  await refresh('2025-03-31T14:59Z')
  assert.deepEqual(archive().accounts.alice.days, {})
  await assert.rejects(refresh('2025-03-31T15:00Z', true), /No accounts/)
  await refresh('2025-04-03')
  await refresh('2025-04-03')
  assert.deepEqual(archive().accounts.alice.days, { '2025-03-01': 1 })
  assert.deepEqual(calls, [null, '2025-03-12T00:00:00Z', null, null, '2025-03-26T00:00:00Z'])
})

test('duplicate dates or inactive accounts block every mode without replacing files', async t => {
  const { dir, update, read } = workspace(t)
  await update()
  const original = read('activity.json')
  const calendar = read('all.svg')
  const bob = JSON.stringify(JSON.parse(original).accounts.bob)
  let calls = 0
  for (const bad of [
    original.replace('"bob":', '"bob":' + bob + ',"bob":'),
    original.replace(/("bob":[\s\S]+?)"2025-01-01": 3/, '$1"2025-01-01": 9,"2025-01-01": 1'),
  ]) {
    assert.notEqual(bad, original)
    writeFileSync(join(dir, 'activity.json'), bad)
    for (const mode of ['render', 'update', 'full']) {
      await assert.rejects(update({ mode, env: { ...env, INPUT_ACCOUNTS: 'alice' },
        scan: async () => { calls++; return snapshot('alice') } }), /Duplicate/)
      assert.equal(read('activity.json'), bad)
      assert.equal(read('all.svg'), calendar)
    }
  }
  assert.equal(calls, 0)
})

test('repeated owners in a list are rejected before network access', async t => {
  const { update } = workspace(t)
  let calls = 0
  await assert.rejects(update({ env: { ...env, INPUT_OWNERS: '{"bob":["Org","org"]}' },
    scan: async () => { calls++; return snapshot('alice') } }), /Duplicate/)
  assert.equal(calls, 0)
})

test('changing the SVG theme offline preserves the archive and the standalone HTML', async t => {
  const { update, read } = workspace(t)
  await update()
  const original = read('activity.json')
  const html = read('index.html')
  for (const [theme, animation] of [['bloom', 'blossom'], ['constellation', 'twinkle']]) {
    await update({ mode: 'render', env: { INPUT_THEME: theme } })
    for (const file of ['recent.svg', 'all.svg', 'user-alice.svg', 'user-bob.svg']) {
      assert.ok(read(file).includes('@keyframes ' + animation))
    }
    assert.equal(read('activity.json'), original)
    assert.equal(read('index.html'), html)
  }
})

test('invalid archive time zone types are rejected before a scan', async t => {
  const { update, dir, read } = workspace(t)
  mkdirSync(dir)
  for (const raw of ['null', '{"timeZone":false}']) {
    writeFileSync(join(dir, 'activity.json'), raw)
    await assert.rejects(update(), /Invalid archive/)
    assert.equal(read('activity.json'), raw)
  }
})
