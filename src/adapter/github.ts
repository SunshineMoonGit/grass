import { createHash } from 'node:crypto'
import { login, shiftDay, record, dailyCommits, type Scan } from '../domain/activity.ts'
import { ScanFailure, type ScanRequest } from '../application/update.ts'
import type { Grant } from './inputs.ts'

type Options = ScanRequest & { grants: Grant[]; day: (timestamp: string) => string }
type Query = (query: string, variables: object) => Promise<Record<string, unknown>>
type Filter = { author: string; since: string | null; privacy: string | null }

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

async function* pages(first: unknown, next: (cursor: string) => Promise<unknown>): AsyncGenerator<Record<string, unknown>> {
  let page = first
  const seen = new Set<string>()
  while (true) {
    if (!record(page) || !record(page.pageInfo)) throw new Error('Invalid GitHub page')
    const { nodes, pageInfo } = page
    if (!Array.isArray(nodes) || typeof pageInfo.hasNextPage !== 'boolean') {
      throw new Error('Invalid GitHub page')
    }
    for (const node of nodes) {
      if (!record(node)) throw new Error('Invalid GitHub node')
      yield node
    }
    if (!pageInfo.hasNextPage) return
    const cursor = pageInfo.endCursor
    if (typeof cursor !== 'string' || !cursor || seen.has(cursor)) throw new Error('Invalid GitHub cursor')
    seen.add(cursor)
    page = await next(cursor)
  }
}

function rejectResponse(response: Response, errors: unknown): never {
  const { status, headers } = response
  const has = (type: string) => Array.isArray(errors) && errors.some(e => e?.type === type)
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

export type Send = (url: string, request: {
  method: 'POST'; headers: Record<string, string>; body: string; redirect: 'error'; signal: AbortSignal
}) => Promise<Response>

function client(token: string, send: Send): Query {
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
    const payload: unknown = await response.json().catch(() => null)
    const { data, errors } = record(payload) ? payload : {}
    if (!response.ok || !record(data) || (errors && (!Array.isArray(errors) || errors.length))) {
      rejectResponse(response, errors)
    }
    return data
  }
}

async function* ownerHistory(query: Query, owner: string, filter: Filter, repositories: Set<string>) {
  const repoPage = async (repoCursor: string | null) => {
    const result = await query(repositoryQuery, { ...filter, owner, repoCursor })
    if (!record(result.repositoryOwner)) throw new ScanFailure('Check repository owner and read access.')
    return result.repositoryOwner.repositories
  }
  for await (const { id, defaultBranchRef } of pages(await repoPage(null), repoPage)) {
    if (typeof id !== 'string' || !id) throw new ScanFailure('Missing repository ID. Retry the scan.')
    repositories.add(id)
    if (defaultBranchRef === null) continue
    if (!record(defaultBranchRef) || !record(defaultBranchRef.target)) throw new Error('Invalid branch')
    const { id: head, history: first } = defaultBranchRef.target
    const { author, since } = filter
    const next = async (after: string) => {
      const { node } = await query(history, { author, since, head, after })
      if (!record(node)) throw new Error('Invalid history')
      return node.history
    }
    yield* pages(first, next)
  }
}

export async function scanAccount(options: Options, send: Send = fetch): Promise<Scan> {
  const { name, grants, day, today, repoSet } = options
  // A legacy archive has no inventory. Backfill it once before using incremental scans.
  const from = repoSet ? options.from : null
  const repositories = new Set<string>()
  // UTC 전날부터 요청한 뒤 작성자 날짜를 선택한 시간대로 잘라낸다.
  const since = from ? `${shiftDay(from, -1)}T00:00:00Z` : null
  const { days, count } = dailyCommits(from, today)
  let id: string | undefined
  for (const { owners, token, includePrivate } of grants) {
    const query = client(token, send)
    const { user, viewer } = await query(identity, { login: name })
    if (!record(user) || typeof user.id !== 'string' || !user.id || login(user.login) !== name || (id && user.id !== id)
      || (includePrivate && (!record(viewer) || login(viewer.login) !== name))) {
      throw new ScanFailure('Account identity mismatch. Check the login and token owner.')
    }
    id = user.id
    const filter = { author: id, since, privacy: includePrivate ? null : 'PUBLIC' }
    for (const owner of owners) {
      for await (const { oid, authoredDate } of ownerHistory(query, owner, filter, repositories)) {
        if (typeof oid !== 'string' || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(oid) || typeof authoredDate !== 'string') {
          throw new Error('Invalid commit')
        }
        count(oid, day(authoredDate))
      }
    }
  }
  if (!id) throw new ScanFailure('Missing account identity.')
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
