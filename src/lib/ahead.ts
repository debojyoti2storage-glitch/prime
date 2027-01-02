// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as ready from 'virtual:shapes'
import { getType, getUnit } from '../data'
import { isFestive } from '../festive/when'
import { useUi } from '../state/store'
import { TIMES } from './daylight'
import { needsLiteGraphics } from './env'
import { onlyFlat, recall } from './kept'
import { fetchLight } from './light'

const PICTURES = import.meta.glob<string>('../assets/rooms/*.webp', { query: '?url', import: 'default', eager: true })

const FABRICS = import.meta.glob<string>('../assets/surfaces/*.webp', { query: '?url', import: 'default', eager: true })

interface Connection {
  saveData?: boolean
  effectiveType?: string
}
const sparing = () => {
  const c = (navigator as { connection?: Connection }).connection
  return !!c?.saveData || /2g/.test(c?.effectiveType ?? '')
}
const rest = () => new Promise<void>((done) => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 3000 }) : setTimeout(done, 200)))

let touched = 0
const untouched = async () => {
  while (performance.now() - touched < 1500 || document.hidden) await new Promise((r) => setTimeout(r, 500))
  await rest()
}

let begin = () => {}
let line = new Promise<void>((r) => (begin = r))
const queue = (jobs: (() => unknown)[]) => {
  for (const job of jobs) line = line.then(rest).then(job).then(() => {}, () => {})
  return line
}
const file = (url: string) => () => fetch(url, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer())

const keepFiles = () => {
  const files = performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.includes('/assets/'))
  if ('serviceWorker' in navigator) void navigator.serviceWorker.ready.then((w) => w.active?.postMessage(files))
}

export async function prepareNext() {
  begin()
  keepFiles()
  if (sparing()) return
  for (const kind of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchmove']) window.addEventListener(kind, () => (touched = performance.now()), { passive: true })
  const lite = needsLiteGraphics()
  await queue([
    () => import('../three/InsideScene'),
    file(ready.rooms),
    () => recall(['rooms']),
    () => lite || fetchLight('room'),
    async () => {
      const { MODELS, loadModel } = await import('../three/assets')
      for (const name of MODELS) {
        await rest()
        await loadModel(name).catch(() => {})
      }
    },
    () => import('../three/Scene'),
    () => lite || fetchLight(useUi.getState().time),
    () => recall(['street', 'front']),
    ...(lite ? [] : [...TIMES.map((time) => () => fetchLight(time)), ...Object.values(FABRICS).map(file)]),
    () => import('../three/RoomPicture'),
    () => import('../ui/PrintSheet'),
    ...Object.entries(PICTURES).filter(([name]) => name.endsWith('-small.webp')).map(([, url]) => file(url)),
  ])
  await line
  keepFiles()
}

export function shapes(type: string) {
  const build = (open: boolean) => async () => {
    if (!here(type)) return
    const [{ surfaces, trimmings }, { CUT }] = await Promise.all([import('../three/flatMeshes'), import('../three/flatShapes')])
    await untouched()
    if (!here(type)) return
    const { furnished } = useUi.getState()
    const festive = furnished && isFestive()
    surfaces(getType(type), open, furnished, festive, needsLiteGraphics())
    if (!festive) return
    await untouched()
    trimmings(getType(type), open, CUT, needsLiteGraphics())
  }
  void queue([() => here(type) && onlyFlat(type), () => here(type) && recall(['rooms', `flat-${type}`]), build(true), build(false)])
}
const here = (type: string) => getUnit(location.pathname.match(/\/flat\/(\w+)/)?.[1] ?? '')?.type === type

const seen = new Set<string>()
export function pictures(letter: string) {
  if (seen.has(letter) || sparing()) return
  seen.add(letter)
  void queue(Object.entries(PICTURES).filter(([name]) => name.includes(`/${letter}-`) && !name.endsWith('-small.webp')).map(([, url]) => file(url))).then(keepFiles)
}
