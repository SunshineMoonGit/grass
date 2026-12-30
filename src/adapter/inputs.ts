import { login, record } from '../domain/activity.ts'

export type Env = Record<string, string | undefined>
export type Grant = { owners: string[]; token: string; includePrivate: boolean }

export function parseUniqueJson(raw: string): unknown {
  // JSON.parse keeps only the last duplicate. Count keys before and after parsing.
  let keys = 0
  const parsed = JSON.parse(raw, (_, value) => {
    if (record(value)) keys += Object.keys(value).length
    return value
  })
  const outsideStrings = raw.replace(/"(?:[^"\\]|\\.)*"/g, '')
  if (outsideStrings.split(':').length - 1 !== keys) throw new Error('Duplicate JSON key')
  return parsed
}

function loginMap(fields: unknown, names?: string[]) {
  if (!record(fields)) throw new Error('Expected a JSON object')
  const options = new Map<string, unknown>()
  for (const [key, value] of Object.entries(fields)) {
    const name = login(key)
    if ((names && !names.includes(name)) || options.has(name)) throw new Error('Unexpected account setting')
    options.set(name, value)
  }
  return options
}

function access(owners: unknown, token: unknown, includePrivate: boolean): Grant {
  if (typeof token !== 'string' || !token.trim()) throw new Error('Missing GitHub token')
  if (!Array.isArray(owners) || !owners.length) throw new Error('Missing repository owner')
  const names = owners.map(login)
  if (new Set(names).size !== names.length) throw new Error('Duplicate repository owner')
  return { owners: names, token, includePrivate }
}

export function sources(env: Env) {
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

export function accountLabels(raw: string | undefined) {
  const labels = new Map<string, string>()
  for (const [name, label] of loginMap(parseUniqueJson(raw || '{}'))) {
    if (typeof label !== 'string' || !label.trim()) throw new Error('Invalid account label')
    labels.set(name, label)
  }
  return labels
}
