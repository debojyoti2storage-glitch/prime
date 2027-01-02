// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
const PLAIN = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))

function row(host: string) {
  let s = 2166136261
  for (const c of host) s = Math.imul(s ^ c.charCodeAt(0), 16777619)
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 2 ** 32
  }
}

function letters(host: string): string[] {
  const next = row(host)
  const mixed = [...PLAIN]
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[mixed[i], mixed[j]] = [mixed[j]!, mixed[i]!]
  }
  return mixed
}
const swap = (text: string, from: string[], to: string[]) => {
  const map = new Map(from.map((c, i) => [c, to[i]!]))
  return Array.from(text, (c) => map.get(c) ?? c).join('')
}

export const lockText = (text: string, host: string) => swap(text, PLAIN, letters(host))
export const openText = (text: string, host: string) => swap(text, letters(host), PLAIN)

export function turnBytes(file: Uint8Array<ArrayBuffer>, host: string): Uint8Array<ArrayBuffer> {
  const next = row(host)
  const key = Uint8Array.from({ length: 251 }, () => next() * 256)
  return file.map((b, i) => b ^ key[i % 251]!)
}

export const openData = (text: string): unknown => JSON.parse(openText(text, window.location.hostname))
