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

const repositories = `query Repositories(
  $owner: String!, $privacy: RepositoryPrivacy, $author: ID!, $since: GitTimestamp, $repoCursor: String, $after: String
) {
  repositoryOwner(login: $owner) {
    repositories(first: 12, after: $repoCursor, ownerAffiliations: [OWNER], privacy: $privacy,
                 isFork: false, orderBy: {field: NAME, direction: ASC}) {
      ${pageInfo}
      nodes { defaultBranchRef { target { ... on Commit { id ${commits} } } } }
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

export async function scanAccount({ name, owners, token, includePrivate, day, from, today }, send = fetch) {
  async function query(query, variables) {
    try {
      const response = await send('https://api.github.com/graphql', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ query, variables }),
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
      })
      if (!response.ok) throw new Error()
      const { data, errors } = await response.json()
      if (!data || errors?.length) throw new Error()
      return data
    } catch {
      // 응답 본문과 네트워크 오류에 비공개 경로가 포함될 수 있다.
      throw new Error('GitHub request failed')
    }
  }

  const { user, viewer } = await query(identity, { login: name })
  if (!user?.id || login(user.login) !== name || (includePrivate && login(viewer.login) !== name)) {
    throw new Error('GitHub account identity mismatch')
  }

  // UTC 전날부터 요청한 뒤 작성자 날짜를 선택한 시간대로 잘라낸다.
  const since = from ? `${shiftDay(from, -1)}T00:00:00Z` : null
  const filter = { author: user.id, since }
  const seen = new Set()
  const days = {}
  for (const owner of owners) {
    const repoPage = async repoCursor => {
      const result = await query(repositories, {
        ...filter, owner, repoCursor, privacy: includePrivate ? null : 'PUBLIC',
      })
      return result.repositoryOwner.repositories
    }
    for await (const { defaultBranchRef } of pages(await repoPage(null), repoPage)) {
      if (defaultBranchRef === null) continue
      const { id: head, history: first } = defaultBranchRef.target
      const next = async after => (await query(history, { ...filter, head, after })).node.history
      for await (const { oid, authoredDate } of pages(first, next)) {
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
  return { id: user.id, days }
}
