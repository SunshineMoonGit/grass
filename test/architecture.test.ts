import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { update, type ScanAccount } from '../src/application/update.ts'
import type { Archive } from '../src/domain/activity.ts'

test('domain and application imports only point inward, including type imports', () => {
  const allowed = { domain: ['domain'], application: ['domain', 'application'] }
  for (const [layer, targets] of Object.entries(allowed)) {
    const dir = join('src', layer)
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(f => /\.[cm]?[jt]s$/.test(f))
    assert.ok(files.length)
    for (const file of files) {
      const path = join(dir, file)
      const source = readFileSync(path, 'utf8')
      for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
        const target = relative('src', resolve(dirname(path), fileName)).split(/[\\/]/)[0]
        assert.ok(fileName.startsWith('.') && targets.includes(target), path + ' imports ' + fileName)
      }
      assert.doesNotMatch(source, /\b(process|fetch|document|window)\b/, path)
    }
  }
})

test('update only needs an archive and account scanners, with no credentials or storage', async () => {
  const archive: Archive = { version: 1, timeZone: 'UTC', accounts: {} }
  const warnings: string[] = []
  const scanners = new Map<string, ScanAccount>([
    ['alice', async request => {
      assert.deepEqual(request, { name: 'alice', today: '2026-02-01', from: null, repoSet: undefined })
      return { id: 'A', days: { '2026-01-31': 7 } }
    }],
    ['bob', async () => { throw new Error('sensitive') }],
  ])
  const failed = await update(archive, scanners, '2026-02-01', false, message => warnings.push(message))
  assert.deepEqual(failed, ['bob'])
  assert.deepEqual(archive.accounts, { alice: { id: 'A', through: '2026-02-01', days: { '2026-01-31': 7 } } })
  assert.equal(warnings.length, 1)
  assert.doesNotMatch(warnings[0], /sensitive/)
})
