import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** Runs public/sw.js with a stand-in browser and returns its answer to one request. */
function visit(url: string, caches: unknown) {
  const on: Record<string, (e: unknown) => void> = {}
  const self = { addEventListener: (name: string, f: (e: unknown) => void) => { on[name] = f } }
  const site = { ok: true, from: 'site', clone: () => 'copy' }
  new Function('self', 'location', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(self, { origin: 'https://a.in' }, caches, () => Promise.resolve(site))
  let answer: Promise<unknown> | undefined
  on.fetch!({ request: { url, method: 'GET' }, respondWith: (p: Promise<unknown>) => { answer = p } })
  return answer
}
const full = { match: () => Promise.resolve(undefined), put: () => Promise.reject(new Error('QuotaExceededError')), keys: () => Promise.resolve([]) }

describe('files kept on the device', () => {
  it('still answers when the storage is full or switched off', async () => {
    await expect(visit('https://a.in/prime/assets/x.js', { open: () => Promise.resolve(full) })).resolves.toMatchObject({ from: 'site' })
    await expect(visit('https://a.in/prime/assets/x.js', { open: () => Promise.reject(new Error('blocked')) })).resolves.toMatchObject({ from: 'site' })
  })
  it('uses the kept file, and leaves pages and prices alone', async () => {
    await expect(visit('https://a.in/prime/assets/x.js', { open: () => Promise.resolve({ ...full, match: () => Promise.resolve('kept') }) })).resolves.toBe('kept')
    expect(visit('https://a.in/prime/list', {})).toBeUndefined()
  })
})
