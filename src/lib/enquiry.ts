// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { project, typeLabel } from '../data'
import type { Unit } from '../data/schema'
import { ordinal } from './format'
import { t } from './lang'

export const VISIT_TIMES = { any: 'Any time', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' } as const
export type VisitTime = keyof typeof VISIT_TIMES

export const NAME_MAX = 100
export const QUESTION_MAX = 1000

export interface LeadForm {
  name: string
  phone: string
  visitDate: string
  visitTime: VisitTime
  question: string
  consent: boolean
  flats: string[]
}

export interface Lead {
  name: string
  phone: string
  visitDate: string | null
  visitTime: VisitTime
  question: string
  consent: true
  flats: string[]
}

export type LeadResult = { sent: true } | { sent: false; reason: 'demo' | 'failed' }

export function cleanPhone(typed: string): string | null {
  const s = typed.replace(/[\s().-]/g, '')
  const indian = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(s)
  if (indian) return `+91${indian[1]}`
  if (s.startsWith('+91')) return null
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null
}

export function checkLead(f: LeadForm, today: string): Partial<Record<'name' | 'phone' | 'question' | 'visitDate' | 'consent', string>> {
  return {
    ...(f.name.trim() ? {} : { name: t('Please enter your name.') }),
    ...(cleanPhone(f.phone) ? {} : { phone: t('Please enter a 10-digit mobile number, or a number with its country code.') }),
    ...(f.question.trim().length > QUESTION_MAX ? { question: t('Please keep your question under {n} letters, or call us.', { n: QUESTION_MAX }) } : {}),
    ...(f.visitDate && f.visitDate < today ? { visitDate: t('Please choose today or a later date.') } : {}),
    ...(f.consent ? {} : { consent: t('Please tick this so that we may contact you.') }),
  }
}

export function enquiryText(flats: Unit[], site: string): string {
  const place = `${project.name}, ${project.block}`
  if (flats.length === 0) return `Hello, I would like to know more about the flats in ${place}.`
  const lines = flats.map((u) => `Flat ${u.id} (${typeLabel(u)}, ${ordinal(u.floor)} floor)${u.status === 'sold' ? ' - marked sold' : ''}: ${site}/flat/${u.id}`)
  const ask = flats.every((u) => u.status === 'sold')
    ? 'I see it is sold. Is a similar flat available?'
    : 'Please send me the price and availability.'
  return [`Hello, I am interested in ${place}:`, ...lines, ask].join('\n')
}

export function priceText(unit: Unit, site: string): string {
  return `Hello, please send me the price of flat ${unit.id} (${typeLabel(unit)}, ${ordinal(unit.floor)} floor) in ${project.name}, ${project.block}: ${site}/flat/${unit.id}`
}

export function whatsappLink(number: string | null, text: string): string | null {
  return number ? `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : null
}

export async function submitLead(
  lead: Lead,
  endpoint: string | null,
  send: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<LeadResult> {
  if (!endpoint) return { sent: false, reason: 'demo' }
  try {
    const res = await send(endpoint, {
      method: 'POST',
      body: JSON.stringify({ enquiry: lead }),
      signal: AbortSignal.timeout(25_000),
    })
    const answer = res.ok ? ((await res.json()) as { ok?: boolean }) : null
    return answer?.ok === true ? { sent: true } : { sent: false, reason: 'failed' }
  } catch {
    return { sent: false, reason: 'failed' }
  }
}
