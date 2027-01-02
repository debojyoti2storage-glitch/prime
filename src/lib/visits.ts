// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
type Send = (url: string, init?: RequestInit) => Promise<Response>
type Memory = Pick<Storage, 'getItem' | 'setItem'>

const DAY = 'last-visit'

export async function countVisit(url: string, today: string, memory: Memory, send: Send = fetch): Promise<number | null> {
  try {
    const first = memory.getItem(DAY) !== today
    const res = await send(`${url}?visit=${first ? 'new' : 'read'}`, { signal: AbortSignal.timeout(20_000) })
    const { visits } = (await res.json()) as { visits?: unknown }
    if (typeof visits !== 'number') return null
    if (first) memory.setItem(DAY, today)
    return visits
  } catch {
    return null
  }
}
