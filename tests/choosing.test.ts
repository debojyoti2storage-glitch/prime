import { describe, expect, it, vi } from 'vitest'
import projectJson from '../data/project.json'
import unitTypes from '../data/unit-types.json'
import unitsFile from '../data/units.json'
import { flatIdFrom, getUnit, project, typeLabel, units } from '../src/data'
import { validateData } from '../src/data/validate'
import { NO_FILTERS, activeFilters, budgetSteps, matchesFilters, matchesSearch, matchingIds, withFloor } from '../src/lib/filters'
import { liveUnits } from '../src/lib/liveUnits'
import { flatsFromParam, similarAvailable, toggled } from '../src/lib/shortlist'
import { checkLead, cleanPhone, enquiryText, QUESTION_MAX, submitLead, whatsappLink, type Lead } from '../src/lib/enquiry'

const LAKH = 100_000
/** As staff see them, at a made-up rate. */
const priced = liveUnits({}, { pricePerSqft: 2500, flatPrices: {} })
const amount = (u: { price: unknown }) => (typeof u.price === 'number' ? u.price : 0)
const count = (f: Partial<typeof NO_FILTERS>) => units.filter((u) => matchesFilters(u, { ...NO_FILTERS, ...f })).length

describe('filters', () => {
  it('match every flat when nothing is chosen', () => {
    expect(count({})).toBe(units.length)
    expect(activeFilters(NO_FILTERS)).toBe(0)
    expect(matchingIds(units, NO_FILTERS)).toBeNull()
  })

  it('narrow by type, floors and availability together', () => {
    expect(count({ type: '3BHK' })).toBe(44)
    expect(count({ minFloor: 3, maxFloor: 5 })).toBe(24)
    expect(count({ availableOnly: true })).toBe(units.filter((u) => u.status === 'available').length)
    const both = units.filter((u) => u.type === '2BHK' && u.floor === 7 && u.status === 'available')
    expect([...matchingIds(units, { ...NO_FILTERS, type: '2BHK', minFloor: 7, maxFloor: 7, availableOnly: true })!]).toEqual(both.map((u) => u.id))
  })

  it('narrow by facing and by highest price', () => {
    expect(count({ facing: 'SE' })).toBe(units.filter((u) => u.facing === 'SE').length)
    const cheap = priced.filter((u) => matchesFilters(u, { ...NO_FILTERS, maxPrice: 25 * LAKH }))
    expect(cheap.length).toBeLessThan(units.length)
    expect(cheap.every((u) => amount(u) <= 25 * LAKH)).toBe(true)
  })

  it('keep a flat without a price: nobody can say it is over budget', () => {
    expect(matchesFilters({ ...units[0]!, price: null }, { ...NO_FILTERS, maxPrice: LAKH })).toBe(true)
    expect(matchesFilters({ ...units[0]!, price: 'locked' }, { ...NO_FILTERS, maxPrice: LAKH })).toBe(true)
  })

  it('count a floor range as one filter', () => {
    expect(activeFilters({ ...NO_FILTERS, minFloor: 2, maxFloor: 4, type: '2BHK' })).toBe(2)
  })

  it('keep the floor range the right way round', () => {
    expect(withFloor({ ...NO_FILTERS, maxFloor: 4 }, 'minFloor', 9)).toMatchObject({ minFloor: 9, maxFloor: 9 })
    expect(withFloor({ ...NO_FILTERS, minFloor: 6 }, 'maxFloor', 2)).toMatchObject({ minFloor: 2, maxFloor: 2 })
  })

  it('offer a short list of round budgets that covers the dearest flat', () => {
    const steps = budgetSteps(priced)
    const prices = priced.map(amount).filter(Boolean)
    expect(steps.length).toBeGreaterThan(2)
    expect(steps.length).toBeLessThanOrEqual(8)
    expect(steps.every((s) => s % LAKH === 0)).toBe(true)
    expect(steps[0]).toBeGreaterThanOrEqual(Math.min(...prices))
    expect(steps.at(-1)).toBeGreaterThanOrEqual(Math.max(...prices))
    expect(budgetSteps(units), 'hidden prices must not show through').toEqual([])
  })
})

describe('flat names', () => {
  it('are the floor number and the letter on the plan', () => {
    expect(units[0]!.id).toBe('1A')
    expect(units.at(-1)!.id).toBe('11H')
  })

  it('are understood in links however they are typed, and in the older 703 form', () => {
    expect(flatIdFrom('7c')).toBe('7C')
    expect(flatIdFrom('703')).toBe('7C')
    expect(flatIdFrom('1108')).toBe('11H')
    expect(flatIdFrom('1f2')).toBe('1F2')
    for (const bad of ['1F', '12A', '709', 'x', undefined]) expect(flatIdFrom(bad)).toBeUndefined()
  })

  it('show 1F as two sold 1 BHK flats, with nothing invented about them', () => {
    const halves = units.filter((u) => u.floor === 1 && u.position === 'F')
    expect(halves.map((u) => [u.id, typeLabel(u), u.status, u.carpetArea, u.price])).toEqual([
      ['1F1', '1 BHK', 'sold', null, null],
      ['1F2', '1 BHK', 'sold', null, null],
    ])
  })

  it('are found by search without dragging in other floors', () => {
    const find = (q: string) => units.filter((u) => matchesSearch(u, q)).map((u) => u.id)
    expect(find('1c')).toEqual(['1C'])
    expect(find('3BHK floor 1')).toEqual(['1A', '1D', '1E', '1H'])
    expect(find('2 bhk floor 7 available')).toEqual(['7F', '7G'])
    expect(find('1f')).toEqual(['1F1', '1F2'])
  })
})

describe('shortlist and compare', () => {
  it('adds a flat, and takes it off again', () => {
    expect(toggled(['7A'], '8D')).toEqual(['7A', '8D'])
    expect(toggled(['7A', '8D'], '7A')).toEqual(['8D'])
  })

  it('reads flats from a link, dropping unknown and repeated ones', () => {
    expect(flatsFromParam('7A,999,7A, 8D')).toEqual(['7A', '8D'])
    expect(flatsFromParam('7A,7B,7C,7D', 3)).toEqual(['7A', '7B', '7C'])
    expect(flatsFromParam(null)).toEqual([])
  })

  it('suggests available flats of the same type, nearest floor first', () => {
    const unit = getUnit('7C')!
    const found = similarAvailable(units, unit)
    expect(found).toHaveLength(3)
    expect(found.every((u) => u.type === unit.type && u.status === 'available' && u.id !== unit.id)).toBe(true)
    const gaps = found.map((u) => Math.abs(u.floor - unit.floor))
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b))
    expect(gaps[0]).toBe(0)
  })
})

describe('enquiry', () => {
  const available = units.find((u) => u.status === 'available')!
  const sold = getUnit('7C')!
  const good = { name: 'Test Buyer', phone: '98300 12345', visitDate: '', visitTime: 'any' as const, question: '', consent: true, flats: [available.id] }

  it('names each flat, the block and its link', () => {
    const text = enquiryText([available], 'https://example.test')
    expect(text).toContain(`Flat ${available.id}`)
    expect(text).toContain(project.block)
    expect(text).toContain(`https://example.test/flat/${available.id}`)
  })

  it('asks for similar flats when the flat is sold', () => {
    expect(enquiryText([sold], 'https://example.test')).toMatch(/sold.*similar/is)
  })

  it('works without a chosen flat', () => {
    expect(enquiryText([], 'https://example.test')).toContain(project.name)
  })

  it('makes a WhatsApp link only when there is a number', () => {
    expect(whatsappLink(null, 'Hi')).toBeNull()
    expect(whatsappLink('+91 98300 12345', 'Flat 7A & 7B?')).toBe('https://wa.me/919830012345?text=Flat%207A%20%26%207B%3F')
  })

  it('accepts Indian mobile numbers however they are typed, and numbers from abroad', () => {
    expect(cleanPhone('98300 12345')).toBe('+919830012345')
    expect(cleanPhone('098300-12345')).toBe('+919830012345')
    expect(cleanPhone('+91 98300 12345')).toBe('+919830012345')
    expect(cleanPhone('919830012345')).toBe('+919830012345')
    expect(cleanPhone('+44 20 7946 0958')).toBe('+442079460958')
    for (const bad of ['', '12345', '1234567890', '98300 1234x', '+91 12345']) expect(cleanPhone(bad), bad).toBeNull()
  })

  it('needs a name, a phone number and consent', () => {
    expect(checkLead(good, '2026-12-23')).toEqual({})
    expect(Object.keys(checkLead({ ...good, name: ' ', phone: '123', consent: false }, '2026-12-23'))).toEqual(['name', 'phone', 'consent'])
  })

  it('does not take a visit date in the past', () => {
    expect(checkLead({ ...good, visitDate: '2026-12-22' }, '2026-12-23')).toHaveProperty('visitDate')
    expect(checkLead({ ...good, visitDate: '2026-12-23' }, '2026-12-23')).toEqual({})
  })

  it('takes a question, but not a book', () => {
    expect(checkLead({ ...good, question: 'Is there a lift?' }, '2026-12-23')).toEqual({})
    expect(checkLead({ ...good, question: 'x'.repeat(QUESTION_MAX + 1) }, '2026-12-23')).toHaveProperty('question')
  })

  const lead: Lead = { name: 'Test Buyer', phone: '+919830012345', visitDate: null, visitTime: 'any', question: 'Is there a lift?', flats: ['7A'], consent: true }

  it('never claims to have sent anything in demo mode', async () => {
    const send = vi.fn()
    expect(await submitLead(lead, null, send)).toEqual({ sent: false, reason: 'demo' })
    expect(send).not.toHaveBeenCalled()
  })

  it('says sent only when the receiver confirms it', async () => {
    const url = 'https://example.test/leads'
    const ok = vi.fn(() => Promise.resolve(new Response('{"ok":true}', { status: 200 })))
    expect(await submitLead(lead, url, ok)).toEqual({ sent: true })
    const [to, init] = ok.mock.calls[0] as unknown as [string, RequestInit]
    expect(to).toBe(url)
    expect(JSON.parse(init.body as string)).toMatchObject({ enquiry: { phone: lead.phone, flats: ['7A'], question: 'Is there a lift?', consent: true } })
    // Google's scripts cannot answer the extra question browsers ask before sending JSON.
    expect(init.headers).toBeUndefined()
    for (const odd of ['{"ok":false}', '{}', '<html>Sign in</html>'])
      expect(await submitLead(lead, url, () => Promise.resolve(new Response(odd, { status: 200 }))), odd).toEqual({ sent: false, reason: 'failed' })
    expect(await submitLead(lead, url, () => Promise.resolve(new Response('', { status: 500 })))).toEqual({ sent: false, reason: 'failed' })
    expect(await submitLead(lead, url, () => Promise.reject(new Error('offline')))).toEqual({ sent: false, reason: 'failed' })
  })
})

describe('contact settings', () => {
  const check = (change: (p: typeof projectJson) => void) => {
    const p = JSON.parse(JSON.stringify(projectJson)) as typeof projectJson
    change(p)
    return validateData({ project: p, unitTypes, units: unitsFile }).errors.join('\n')
  }
  it('reject an enquiry address that is not secure', () => {
    expect(check((p) => ((p.leads as { endpoint: string | null }).endpoint = 'http://example.test'))).toMatch(/leads\.endpoint/)
    expect(check((p) => ((p.leads as { endpoint: string | null }).endpoint = 'https://example.test/x'))).toBe('')
  })
  it('reject a WhatsApp number without its country code', () => {
    expect(check((p) => ((p.contacts as { whatsapp: string | null }).whatsapp = '98300 12345'))).toMatch(/contacts\.whatsapp/)
    expect(check((p) => ((p.contacts as { whatsapp: string | null }).whatsapp = '+91 98300 12345'))).toBe('')
  })
})

