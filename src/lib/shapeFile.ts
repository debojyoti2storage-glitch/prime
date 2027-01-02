// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { turnBytes } from './lock'

const KINDS = { f: Float32Array, b: Uint8Array, s: Uint16Array, i: Uint32Array }
type Kind = keyof typeof KINDS
type Numbers = Float32Array | Uint8Array | Uint16Array | Uint32Array
interface Note {
  $: [Kind, number, number, number]
}

const STEPS: Record<string, number> = { position: 1000, uv: 1000, aLook: 1000, normal: 1000, color: 4095, amount: 510, from: 510, nook: 510 }
const kindOf = (a: Numbers) => (Object.keys(KINDS) as Kind[]).find((k) => a instanceof KINDS[k])!

export function writeShapes(things: unknown): Uint8Array<ArrayBuffer> {
  const all: number[][] = []
  const note = (v: unknown, name: string, size: number): unknown => {
    if (ArrayBuffer.isView(v)) {
      const a = v as Numbers
      const step = a instanceof Float32Array ? STEPS[name] : 1
      if (!step) throw new Error(`no step known for ${name}`)
      const out: number[] = []
      for (let c = 0; c < size; c++)
        for (let i = c, last = 0; i < a.length; i += size) {
          const n = Math.round(a[i]! * step)
          const d = n - last
          if (!(Math.abs(d) < 2 ** 23)) throw new Error(`${name} goes too far: ${a[i]}`)
          out.push(d < 0 ? -2 * d - 1 : 2 * d)
          last = n
        }
      all.push(out)
      return { $: [kindOf(a), a.length, size, step] } satisfies Note
    }
    if (Array.isArray(v)) return v.map((x) => note(x, name, 1))
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, k === 'array' ? note(x, name, Number(o.size)) : note(x, k, 1)]))
    }
    return v
  }
  const head = new TextEncoder().encode(JSON.stringify(note(things, '', 1)))
  const count = all.reduce((n, a) => n + a.length, 0)
  const file = new Uint8Array(4 + head.length + 3 * count)
  new DataView(file.buffer).setUint32(0, head.length, true)
  file.set(head, 4)
  let at = 4 + head.length
  for (const a of all) for (const n of a) { file[at] = n & 255; file[at + count] = (n >> 8) & 255; file[at + 2 * count] = n >> 16; at++ }
  return file
}

export const unzip = async (zipped: ArrayBuffer) =>
  new Uint8Array(await new Response(new Blob([turnBytes(new Uint8Array(zipped), location.hostname)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())

export function readShapes(file: Uint8Array<ArrayBuffer>): Record<string, unknown> {
  const length = new DataView(file.buffer, file.byteOffset).getUint32(0, true)
  let at = 4 + length
  const count = (file.length - at) / 3
  return JSON.parse(new TextDecoder().decode(file.subarray(4, at)), (_, v: unknown) => {
    const n = (v as Note | null)?.$
    if (!n) return v
    const [kind, total, size, step] = n
    const a = new KINDS[kind](total)
    for (let c = 0; c < size; c++)
      for (let i = c, last = 0; i < total; i += size, at++) {
        const d = file[at]! | (file[at + count]! << 8) | (file[at + 2 * count]! << 16)
        last += d & 1 ? -((d + 1) >> 1) : d >> 1
        a[i] = last / step
      }
    return a
  }) as Record<string, unknown>
}
