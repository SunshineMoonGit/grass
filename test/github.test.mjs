import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar } from '../src/activity.mjs'
import { scanAccount } from '../src/github.mjs'

const user = { id: 'U_a', login: 'Alice' }
const profile = { user, viewer: { login: 'alice' } }
const grant = { owners: ['alice'], token: 'test-input', includePrivate: false }
const options = {
  name: 'alice', grants: [grant],
  day: calendar('Asia/Seoul'), from: null, today: '2025-01-01',
}
const page = (nodes, endCursor = null) => ({
  nodes, pageInfo: { endCursor, hasNextPage: endCursor !== null },
})
const repos = (nodes, cursor) => ({ repositoryOwner: { repositories: page(nodes, cursor) } })
const branch = history => ({ defaultBranchRef: { target: { id: 'head', history } } })
const commit = (digit, authoredDate = '2024-12-31T15:00:00Z') => ({ oid: digit.repeat(40), authoredDate })

function replies(...responses) {
  const calls = []
  const fetch = async (url, request) => {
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
  assert.deepEqual(result, { id: 'U_a', days: { '2024-12-31': 1, '2025-01-01': 2 } })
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
  const result = await scanAccount({ ...options, from: '2024-12-24', grants }, api.fetch)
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
      error => !/private-body|test-input/.test(error.message))
  }
  for (const response of [
    Response.json({ data: profile, errors: [{ message: 'private-body' }] }),
    new Response('private-body', { status: 403 }), new Response('private-body'),
    Response.json({ data: null }),
  ]) {
    await assert.rejects(scanAccount(options, async () => response), /GitHub request failed/)
  }
})
