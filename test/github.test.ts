import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar } from '../src/domain/activity.ts'
import { scanAccount, type Send } from '../src/adapter/github.ts'

const user = { id: 'U_a', login: 'Alice' }
const profile = { user, viewer: { login: 'alice' } }
const grant = { owners: ['alice'], token: 'test-input', includePrivate: false }
const options = {
  name: 'alice', grants: [grant],
  day: calendar('Asia/Seoul'), from: null, today: '2025-01-01',
}
const page = (nodes: unknown, endCursor: string | null = null) => ({
  nodes, pageInfo: { endCursor, hasNextPage: endCursor !== null },
})
const repos = (nodes: (object | null)[] | null, cursor?: string) => ({ repositoryOwner: { repositories: page(nodes?.map(n => n && ({ id: 'repo', ...n })) ?? null, cursor) } })
const branch = (history: unknown) => ({ defaultBranchRef: { target: { id: 'head', history } } })
const commit = (digit: string, authoredDate = '2024-12-31T15:00:00Z') => ({ oid: digit.repeat(40), authoredDate })

function replies(...responses: unknown[]) {
  const calls: (Parameters<Send>[1] & { url: string; query: string; variables: Record<string, unknown> })[] = []
  const fetch: Send = async (url, request) => {
    calls.push({ url, ...request, ...JSON.parse(request.body) })
    const data = responses.shift()
    if (data instanceof Error) throw data
    return Response.json({ data })
  }
  return { calls, fetch }
}

test('paginate both connections, skip empty repositories and deduplicate OIDs across owners', async () => {
  const api = replies(profile,
    repos([branch(page([commit('a')], 'next-commits'))], 'next-repos'),
    { node: { history: page([commit('b', '2024-12-31T14:59:59Z')]) } },
    repos([{ defaultBranchRef: null }]),
    repos([branch(page([commit('a'), commit('c'), commit('d', '2025-01-02T12:00:00Z')]))]))
  const grants = [{ ...grant, owners: ['alice', 'org'] }]
  const result = await scanAccount({ ...options, grants }, api.fetch)
  assert.deepEqual(result, { repoSet: result.repoSet, id: 'U_a', days: { '2024-12-31': 1, '2025-01-01': 2 } })
  assert.equal(api.calls.length, 5)
  for (const item of api.calls) {
    assert.equal(item.url, 'https://api.github.com/graphql')
    assert.equal(item.method, 'POST')
    assert.equal(item.redirect, 'error')
    assert.equal(item.headers.authorization, 'Bearer test-input')
    assert.ok(!item.body.includes('test-input'))
  }
  const [, first, extra, second, org] = api.calls
  assert.match(first.query, /isFork:\s*false/)
  assert.match(first.query, /ownerAffiliations:\s*\[OWNER\]/)
  assert.equal(first.variables.privacy, 'PUBLIC')
  assert.equal(first.variables.since, null)
  assert.equal(extra.variables.head, 'head')
  assert.equal(extra.variables.after, 'next-commits')
  assert.equal(second.variables.repoCursor, 'next-repos')
  assert.equal(org.variables.owner, 'org')
  for (const request of api.calls.slice(1)) {
    assert.equal(request.variables.author, 'U_a')
    assert.match(request.query, /author:\s*\{\s*id:\s*\$author/)
  }
})

test('incremental history filters on the authored local date and includes the first day', async () => {
  const api = replies(profile, repos([branch(page([
    commit('1', '2024-12-23T14:59:59Z'), commit('2', '2024-12-23T15:00:00Z'),
  ]))]))
  const grants = [{ ...grant, includePrivate: true }]
  const { repoSet } = await scanAccount(options, replies(profile, repos([branch(page([]))])).fetch)
  const result = await scanAccount({ ...options, repoSet, from: '2024-12-24', grants }, api.fetch)
  assert.deepEqual(result.days, { '2024-12-24': 1 })
  assert.equal(api.calls[1].variables.privacy, null)
  assert.equal(api.calls[1].variables.since, '2024-12-23T00:00:00Z')
})

test('an explicit private token must belong to the requested account', async () => {
  const api = replies({ user, viewer: { login: 'other' } })
  const grants = [{ ...grant, includePrivate: true }]
  await assert.rejects(scanAccount({ ...options, grants }, api.fetch), /identity/)
  assert.equal(api.calls.length, 1)
})

test('the same login must resolve to the same GitHub user across owner tokens', async () => {
  const other = { ...profile, user: { ...user, id: 'U_other' } }
  const api = replies(profile, repos([]), other)
  const grants = ['alice', 'org'].map(owner => ({ owners: [owner], token: owner, includePrivate: true }))
  await assert.rejects(scanAccount({ ...options, grants }, api.fetch), /identity/)
  assert.equal(api.calls.length, 3)
})

test('reject incomplete scans, partial GraphQL responses and invalid cursors', async () => {
  const missing = { ...profile, user: null }
  const repeated = repos([], 'same')
  for (const sequence of [[missing], [{ ...profile, user: { login: 'other', id: 'U_a' } }],
    [profile, { repositoryOwner: null }], [profile, repos([null])], [profile, repos(null)],
    [profile, repos([branch({ nodes: [], pageInfo: {} })])],
    [profile, repos([branch(page([{ oid: '', authoredDate: 'bad' }]))])],
    [profile, repos([branch(page([{ oid: 'a'.repeat(40), authoredDate: null }]))])],
    [profile, repeated, repeated], [profile, repos([], '')],
    [profile, repos([branch(page([commit('1')], 'more'))]), new Error('private-body')]]) {
    await assert.rejects(scanAccount(options, replies(...sequence).fetch),
      error => error instanceof Error && !/private-body|test-input/.test(error.message))
  }
  for (const response of [
    Response.json({ data: profile, errors: [{ message: 'private-body' }] }),
    new Response('private-body', { status: 403 }), new Response('private-body'),
    Response.json({ data: null }),
  ]) {
    await assert.rejects(scanAccount(options, async () => response), /GitHub request failed/)
  }
})

test('repo changes backfill older commits, retries and rotation keep incremental dates', async () => {
  const repository = (id: string) => ({ id, ...branch(page([commit('a', '2023-01-01T00:00:00Z')])) })
  const first = await scanAccount(options, replies(profile, repos([repository('private-id')])).fetch)
  assert.ok(first.repoSet)
  assert.match(first.repoSet, /^[a-f0-9]{64}$/)
  assert.doesNotMatch(JSON.stringify(first), /private-id/)
  const from = '2024-12-24'
  for (const repoSet of [undefined, first.repoSet]) {
    const changed = repos([repository('different-id')])
    const api = replies(profile, changed, profile, changed)
    const next = await scanAccount({ ...options, from, repoSet }, api.fetch)
    assert.equal(next.days['2023-01-01'], 1)
    assert.equal(api.calls.at(-1)?.variables.since, null)
    const retry = replies(profile, changed)
    const result = await scanAccount({ ...options, grants: [{ ...grant, token: 'new' }], from, repoSet: next.repoSet }, retry.fetch)
    assert.equal(result.repoSet, next.repoSet)
    assert.equal(retry.calls.at(-1)?.variables.since, '2024-12-23T00:00:00Z')
  }
})

test('only safe guidance crosses the GitHub error boundary', async () => {
  for (const [response, reason] of [
    [new Response('private-body', { status: 401 }), /expired/],
    [new Response('private-body', { status: 403 }), /permissions/],
    [new Response('private-body', { status: 404 }), /access/],
    [new Response('private-body', { status: 429 }), /rate limit/],
    [new Response('private-body', { status: 503 }), /retry/],
    [Response.json({ errors: [{ type: 'RATE_LIMITED' }] }), /rate limit/],
    [Response.json({ errors: [{ message: 'private-body' }] }, { headers: { 'x-ratelimit-remaining': '0' } }), /rate limit/],
    [Response.json({ errors: [{ type: 'FORBIDDEN' }], data: profile }), /permissions/],
    [Response.json({ errors: [{ type: 'NOT_FOUND' }] }), /access/],
    [null, /network/],
  ] as const) {
    await assert.rejects(scanAccount(options, async () => {
      if (!response) throw Error('private-body')
      return response
    }), e => e instanceof Error && reason.test(e.message) && !/private-body|test-input/.test(e.message))
  }
})

test('changing access during a backfill or a missing repository ID invalidates the scan', async () => {
  const api = replies(profile, repos([{ id: 'A', defaultBranchRef: null }]), profile, repos([]))
  await assert.rejects(scanAccount({ ...options, from: '2024-12-24', repoSet: '0'.repeat(64) }, api.fetch), /changed/)
  await assert.rejects(scanAccount(options, replies(profile, repos([{ id: null }])).fetch), /repository ID/)
})

test('reordering repository pages does not trigger another full scan', async () => {
  const a = { id: 'A', defaultBranchRef: null }
  const b = { id: 'B', defaultBranchRef: null }
  const { repoSet } = await scanAccount(options, replies(profile, repos([a, b])).fetch)
  const api = replies(profile, repos([b], 'next'), repos([a]))
  const scan = await scanAccount({ ...options, from: '2024-12-24', repoSet }, api.fetch)
  assert.equal(scan.repoSet, repoSet)
  assert.equal(api.calls.length, 3)
})

test('malformed histories, branches and empty grants cannot produce a scan', async () => {
  await assert.rejects(scanAccount({ ...options, grants: [] }, replies().fetch), /identity/)
  for (const sequence of [
    [profile, repos([{ defaultBranchRef: {} }])],
    [profile, repos([branch(page([], 'next'))]), { node: null }],
    [profile, repos([branch(null)])],
    [profile, repos([branch({ nodes: [] })])],
  ]) {
    await assert.rejects(scanAccount(options, replies(...sequence).fetch), /Invalid/)
  }
})
