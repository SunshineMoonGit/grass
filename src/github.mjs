import { createHash } from 'node:crypto'
import { login, shiftDay } from './activity.mjs'

const identity = `query Identity($login: String!) {
  viewer { login }
  user(login: $login) { id login }
}`

const pageInfo = 'pageInfo { hasNextPage endCursor }'
const commits = `history(first: 100, author: { id: $author }, since: $since, after: $after) {
  ${pageInfo}
  nodes { oid authoredDate }
}`

const repositoryQuery = `query Repositories(
  $owner: String!, $privacy: RepositoryPrivacy, $author: ID!, $since: GitTimestamp, $repoCursor: String, $after: String
) {
  repositoryOwner(login: $owner) {
    repositories(first: 12, after: $repoCursor, ownerAffiliations: [OWNER], privacy: $privacy,
                 isFork: false, orderBy: {field: NAME, direction: ASC}) {
      ${pageInfo}
      nodes { id defaultBranchRef { target { ... on Commit { id ${commits} } } } }
    }
  }
}`

const history = `query History($head: ID!, $author: ID!, $since: GitTimestamp, $after: String!) {
  node(id: $head) { ... on Commit { ${commits} } }
}`

async function* pages(first, next) {
  let page = first
  const seen = new Set()
  while (true) {
    const { nodes, pageInfo } = page
    if (!Array.isArray(nodes) || typeof pageInfo.hasNextPage !== 'boolean') {
      throw new Error('Invalid GitHub page')
    }
    yield* nodes
    if (!pageInfo.hasNextPage) return
    const cursor = pageInfo.endCursor
    if (!cursor || seen.has(cursor)) throw new Error('Invalid GitHub cursor')
    seen.add(cursor)
    page = await next(cursor)
  }
}

// Only fixed guidance may cross the boundary into public Actions logs.
export class ScanFailure extends Error {
  constructor(hint) {
    super('GitHub request failed. ' + hint)
  }
}

function rejectResponse(response, errors = []) {
  const { status, headers } = response
  const has = type => Array.isArray(errors) && errors.some(e => e?.type === type)
  if (status === 401) throw new ScanFailure('Token invalid or expired. Replace the Actions secret.')
  if (status === 429 || has('RATE_LIMITED') || headers.get('x-ratelimit-remaining') === '0'
    || headers.has('retry-after')) {
    throw new ScanFailure('GitHub rate limit reached. Wait before retrying.')
  }
  if (status === 403 || has('FORBIDDEN')) {
    throw new ScanFailure('Check token permissions and organization approval.')
  }
  if (status === 404 || has('NOT_FOUND')) {
    throw new ScanFailure('Check the login, repository owner and read access.')
  }
  throw new ScanFailure('Incomplete response. Check GitHub status and retry.')
}

function client(token, send) {
  return async (query, variables) => {
    let response
    try {
      response = await send('https://api.github.com/graphql', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ query, variables }),
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
      })
    } catch {
      throw new ScanFailure('Check your network connection and retry.')
    }
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload?.data || (payload.errors && (!Array.isArray(payload.errors) || payload.errors.length))) {
      rejectResponse(response, payload?.errors)
    }
    return payload.data
  }
}

async function* ownerHistory(query, owner, filter, repositories) {
  const repoPage = async repoCursor => {
    const result = await query(repositoryQuery, { ...filter, owner, repoCursor })
    if (!result.repositoryOwner) throw new ScanFailure('Check repository owner and read access.')
    return result.repositoryOwner.repositories
  }
  for await (const { id, defaultBranchRef } of pages(await repoPage(null), repoPage)) {
    if (typeof id !== 'string' || !id) throw new ScanFailure('Missing repository ID. Retry the scan.')
    repositories.add(id)
    if (defaultBranchRef === null) continue
    const { id: head, history: first } = defaultBranchRef.target
    const { author, since } = filter
    const next = async after => (await query(history, { author, since, head, after })).node.history
    yield* pages(first, next)
  }
}

export async function scanAccount(options, send = fetch) {
  const { name, grants, day, today, repoSet } = options
  // A legacy archive has no inventory. Backfill it once before using incremental scans.
  const from = repoSet ? options.from : null
  const repositories = new Set()
  // UTC 전날부터 요청한 뒤 작성자 날짜를 선택한 시간대로 잘라낸다.
  const since = from ? `${shiftDay(from, -1)}T00:00:00Z` : null
  const seen = new Set()
  const days = {}
  let id
  for (const { owners, token, includePrivate } of grants) {
    const query = client(token, send)
    const { user, viewer } = await query(identity, { login: name })
    if (!user?.id || login(user.login) !== name || (id && user.id !== id)
      || (includePrivate && login(viewer.login) !== name)) {
      throw new ScanFailure('Account identity mismatch. Check the login and token owner.')
    }
    id = user.id
    const filter = { author: id, since, privacy: includePrivate ? null : 'PUBLIC' }
    for (const owner of owners) {
      for await (const { oid, authoredDate } of ownerHistory(query, owner, filter, repositories)) {
        if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(oid) || typeof authoredDate !== 'string') {
          throw new Error('Invalid commit')
        }
        const date = day(authoredDate)
        if ((from && date < from) || date > today || seen.has(oid)) continue
        seen.add(oid)
        days[date] = (days[date] ?? 0) + 1
      }
    }
  }
  const current = createHash('sha256').update(JSON.stringify([...repositories].sort())).digest('hex')
  if (from && current !== repoSet) {
    // Discard the incremental result. A newly visible repository may have years of history.
    const complete = await scanAccount({ ...options, from: null }, send)
    if (complete.id !== id || complete.repoSet !== current) {
      throw new ScanFailure('Repository access changed during the scan. Retry.')
    }
    return complete
  }
  return { id, days, repoSet: current }
}
