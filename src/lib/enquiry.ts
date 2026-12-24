import { project, typeLabel } from '../data'
import type { Unit } from '../data/schema'
import { ordinal } from './format'

export const VISIT_TIMES = { any: 'Any time', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' } as const
export type VisitTime = keyof typeof VISIT_TIMES

/** Longest name and question that bookings/Code.gs accepts. */
export const NAME_MAX = 100
export const QUESTION_MAX = 1000

export interface LeadForm {
  name: string
  phone: string
  /** yyyy-mm-dd, or empty for no visit date. */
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

/** International form (+919830012345), or null if it cannot be a phone number. */
export function cleanPhone(typed: string): string | null {
  const s = typed.replace(/[\s().-]/g, '')
  const indian = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(s)
  if (indian) return `+91${indian[1]}`
  if (s.startsWith('+91')) return null
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null
}

/** Messages for the fields that need fixing; empty when the form is ready. `today` is yyyy-mm-dd. */
export function checkLead(f: LeadForm, today: string): Partial<Record<'name' | 'phone' | 'question' | 'visitDate' | 'consent', string>> {
  return {
    ...(f.name.trim() ? {} : { name: 'Please enter your name.' }),
    ...(cleanPhone(f.phone) ? {} : { phone: 'Please enter a 10-digit mobile number, or a number with its country code.' }),
    ...(f.question.trim().length > QUESTION_MAX ? { question: `Please keep your question under ${QUESTION_MAX} letters, or call us.` } : {}),
    ...(f.visitDate && f.visitDate < today ? { visitDate: 'Please choose today or a later date.' } : {}),
    ...(f.consent ? {} : { consent: 'Please tick this so that we may contact you.' }),
  }
}

/** Ready-made message naming the flats, for WhatsApp. */
export function enquiryText(flats: Unit[], site: string): string {
  const place = `${project.name}, ${project.block}`
  if (flats.length === 0) return `Hello, I would like to know more about the flats in ${place}.`
  const lines = flats.map((u) => `Flat ${u.id} (${typeLabel(u)}, ${ordinal(u.floor)} floor)${u.status === 'sold' ? ' - marked sold' : ''}: ${site}/flat/${u.id}`)
  const ask = flats.every((u) => u.status === 'sold')
    ? 'I see it is sold. Is a similar flat available?'
    : 'Please send me the price and availability.'
  return [`Hello, I am interested in ${place}:`, ...lines, ask].join('\n')
}

export function whatsappLink(number: string | null, text: string): string | null {
  return number ? `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : null
}

/**
 * The only way an enquiry leaves the site: to the script in bookings/Code.gs, which adds it to the company's sheet.
 * Without an address nothing is sent, and it reports success only when the script has confirmed it.
 */
export async function submitLead(
  lead: Lead,
  endpoint: string | null,
  send: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<LeadResult> {
  if (!endpoint) return { sent: false, reason: 'demo' }
  try {
    const res = await send(endpoint, {
      method: 'POST',
      // Sent as plain text: Google's scripts cannot answer the extra question browsers ask before sending JSON.
      body: JSON.stringify({ enquiry: lead }),
      signal: AbortSignal.timeout(25_000),
    })
    const answer = res.ok ? ((await res.json()) as { ok?: boolean }) : null
    return answer?.ok === true ? { sent: true } : { sent: false, reason: 'failed' }
  } catch {
    return { sent: false, reason: 'failed' }
  }
}
