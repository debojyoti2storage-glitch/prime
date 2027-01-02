// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { getUnit } from '../data'
import type { Status } from '../data/schema'

export type Statuses = Record<string, Status>
export type SaveError = 'password' | 'wait' | 'failed'
type Send = (url: string, init?: RequestInit) => Promise<Response>

const STATUSES: readonly unknown[] = ['available', 'on-hold', 'sold'] satisfies Status[]

interface Answer {
  ok?: boolean
  error?: string
  statuses?: Record<string, unknown>
}

function known(statuses: Record<string, unknown> = {}): Statuses {
  return Object.fromEntries(Object.entries(statuses).filter(([id, s]) => getUnit(id) && STATUSES.includes(s))) as Statuses
}

async function askList(url: string, send: Send, body?: string): Promise<Answer | null> {
  try {
    const res = await send(url, { ...(body ? { method: 'POST', body } : {}), signal: AbortSignal.timeout(20_000) })
    return res.ok ? ((await res.json()) as Answer) : null
  } catch {
    return null
  }
}

export async function fetchStatuses(url: string, send: Send = fetch): Promise<Statuses | null> {
  const answer = await askList(url, send)
  return answer?.ok ? known(answer.statuses) : null
}

export type SaveResult = { ok: true; statuses: Statuses } | { ok: false; error: SaveError }

export async function saveStatus(url: string, change: { password: string; flat: string; status: Status }, send: Send = fetch): Promise<SaveResult> {
  const answer = await askList(url, send, JSON.stringify(change))
  const statuses = known(answer?.statuses)
  if (answer?.ok && statuses[change.flat] === change.status) return { ok: true, statuses }
  return { ok: false, error: answer?.error === 'password' || answer?.error === 'wait' ? answer.error : 'failed' }
}
