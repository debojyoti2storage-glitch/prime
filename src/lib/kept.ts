// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as ready from 'virtual:shapes'
import { needsLiteGraphics } from './env'
import { fetchPhotos } from './fetchPhotos'
import { readShapes, unzip } from './shapeFile'

declare const __BUILD__: string
const version = typeof __BUILD__ === 'string' ? __BUILD__ : ''

export type Group = 'street' | 'front' | 'rooms' | `flat-${string}`
interface Entry {
  version: string
  value: unknown
}

const here = new Map<string, unknown>()
const saved = new Set<string>()
const waiting: { key: string; value: () => unknown }[] = []
const asked = new Map<string, Promise<void>>()

const on = () => version !== '' && typeof indexedDB !== 'undefined'

let opened: Promise<IDBDatabase> | undefined
const open = () =>
  (opened ??= new Promise((done, fail) => {
    const ask = indexedDB.open('kept', 1)
    ask.onupgradeneeded = () => ask.result.createObjectStore('made')
    ask.onsuccess = () => done(ask.result)
    ask.onerror = ask.onblocked = () => fail(new Error('no storage'))
  }))

async function fetchGroup(group: Group): Promise<void> {
  const db = await open()
  await new Promise<void>((done) => {
    const walk = db.transaction('made').objectStore('made').openCursor(IDBKeyRange.bound(`${group}|`, `${group}|\uffff`))
    walk.onerror = () => done()
    walk.onsuccess = () => {
      const at = walk.result
      if (!at) return done()
      const entry = at.value as Entry
      if (entry.version === version) {
        here.set(String(at.key), entry.value)
        saved.add(String(at.key))
      }
      at.continue()
    }
  })
}

async function unpackBeside(zipped: ArrayBuffer): Promise<Record<string, unknown>> {
  const things = await new Promise<Record<string, unknown> | null>((done) => {
    try {
      const worker = new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' })
      const end = (v: Record<string, unknown> | null) => {
        worker.terminate()
        done(v)
      }
      worker.onmessage = (e: MessageEvent<Record<string, unknown> | null>) => end(e.data)
      worker.onerror = () => end(null)
      worker.postMessage(zipped)
    } catch {
      done(null)
    }
  })
  return things ?? readShapes(await unzip(zipped))
}

async function fetchReady(url: string, sign: string): Promise<void> {
  if (!url || here.has(sign)) return
  const answer = await fetch(url)
  if (!answer.ok) return
  for (const [key, value] of Object.entries(await unpackBeside(await answer.arrayBuffer()))) if (!saved.has(key)) here.set(key, value)
}

function readyFor(group: Group): Promise<void> | undefined {
  if (group.startsWith('flat-')) return fetchReady(ready.rooms, `${group}|daylight`)
  if (group !== 'street') return
  const lite = needsLiteGraphics()
  return fetchReady(lite ? ready.lite : ready.full, `street|ground-${lite ? 'lite' : 'full'}`)
}

export function recall(groups: Group[]): Promise<void> {
  const key = groups.join()
  let p = asked.get(key)
  if (!p) {
    const old = on() ? Promise.all(groups.map(fetchGroup)).catch(() => {}) : Promise.resolve()
    const work = old.then(() => Promise.all(groups.map(readyFor))).then(() => {}, () => {})
    const soon = Promise.race([work, new Promise<void>((r) => setTimeout(r, 6000))])
    const pictures = (['street', 'rooms'] as const).filter((g) => groups.includes(g)).map(fetchPhotos)
    asked.set(key, (p = Promise.all([soon, ...pictures]).then(() => {})))
  }
  return p
}

export function take(key: string): unknown {
  const value = here.get(key)
  here.delete(key)
  return value
}

export const hold = (key: string, value: unknown) => void here.set(key, value)

export function onlyFlat(type: string) {
  for (const key of here.keys()) if (key.startsWith('flat-') && !key.startsWith(`flat-${type}|`) && !key.endsWith('|daylight')) here.delete(key)
}

export function keep(key: string, value: () => unknown) {
  if (!on() || saved.has(key)) return
  saved.add(key)
  if (waiting.push({ key, value }) === 1) setTimeout(rest, 4000)
}

const rest = () => ('requestIdleCallback' in window ? requestIdleCallback(() => void saveNext()) : setTimeout(() => void saveNext(), 200))

async function saveNext() {
  const next = waiting[0]
  if (!next) return
  try {
    const db = await open()
    await new Promise<void>((done, fail) => {
      const t = db.transaction('made', 'readwrite')
      t.objectStore('made').put({ version, value: next.value() } satisfies Entry, next.key)
      t.oncomplete = () => done()
      t.onerror = t.onabort = () => fail(new Error('not saved'))
    })
    waiting.shift()
    if (waiting.length) rest()
    else if (saved.has('street|ground-full')) localStorage.setItem('shapes', ready.full)
  } catch {
    waiting.length = 0
  }
}
