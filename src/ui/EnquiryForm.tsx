// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { project } from '../data'
import { leadsUrl } from '../lib/env'
import { checkLead, cleanPhone, NAME_MAX, submitLead, VISIT_TIMES, type Lead, type LeadForm, type VisitTime } from '../lib/enquiry'
import { CallLinks } from './ContactButtons'
import { t } from '../lib/lang'

type Answers = Omit<LeadForm, 'flats'>
type Errors = ReturnType<typeof checkLead>

const EMPTY: Answers = { name: '', phone: '', visitDate: '', visitTime: 'any', question: '', consent: false }
const FIELD_ORDER = ['name', 'phone', 'question', 'visitDate', 'consent'] as const

function localToday(): string {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

export function EnquiryForm({ flats, onSent }: { flats: string[]; onSent: (lead: Lead) => void }) {
  const [answers, setAnswers] = useState(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [unsent, setUnsent] = useState<{ reason: 'demo' | 'failed'; lead: Lead } | null>(null)
  const busy = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const uid = useId()

  function change(part: Partial<Answers>) {
    const next = { ...answers, ...part }
    const still = checkLead({ ...next, flats }, localToday())
    setAnswers(next)
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([field]) => field in still)))
    setUnsent(null)
  }

  async function send(e: FormEvent) {
    e.preventDefault()
    if (busy.current) return
    const field = (name: string) => form.current?.elements.namedItem(name) as HTMLInputElement | null
    const found = checkLead({ ...answers, flats }, localToday())
    if (field('visitDate')?.validity.badInput) found.visitDate = t('Please complete the date, or clear it.')
    const first = FIELD_ORDER.find((f) => found[f])
    flushSync(() => {
      setErrors(found)
      setUnsent(null)
    })
    const phone = cleanPhone(answers.phone)
    if (first || !phone) {
      field(first ?? 'phone')?.focus()
      return
    }

    const lead: Lead = { ...answers, name: answers.name.trim(), question: answers.question.trim(), phone, visitDate: answers.visitDate || null, consent: true, flats }
    busy.current = true
    setSending(true)
    const result = await submitLead(lead, leadsUrl)
    busy.current = false
    setSending(false)
    if (result.sent) onSent(lead)
    else setUnsent({ reason: result.reason, lead })
  }

  const describe = (field: keyof Errors) => ({
    'aria-invalid': field in errors || undefined,
    'aria-describedby': field in errors ? `${uid}-${field}` : undefined,
  })
  const message = (field: keyof Errors) =>
    errors[field] && (
      <p className="field__error" id={`${uid}-${field}`}>
        {errors[field]}
      </p>
    )

  return (
    <form ref={form} className="enquiry" noValidate onSubmit={(e) => void send(e)}>
      {leadsUrl === null && (
        <p className="notice">
          <strong>{t('Demo: this form does not send anything yet.')}</strong> {t('To reach us, please call.')}
        </p>
      )}

      <div className="enquiry__fields">
        <div className="field">
          <label htmlFor={`${uid}-n`}>{t('Your name')}</label>
          <input
            id={`${uid}-n`}
            name="name"
            autoComplete="name"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            required
            readOnly={sending}
            value={answers.name}
            onChange={(e) => change({ name: e.target.value })}
            {...describe('name')}
          />
          {message('name')}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-p`}>{t('Phone number')}</label>
          <input
            id={`${uid}-p`}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            readOnly={sending}
            value={answers.phone}
            onChange={(e) => change({ phone: e.target.value })}
            {...describe('phone')}
          />
          {message('phone')}
        </div>
        <div className="field field--wide">
          <label htmlFor={`${uid}-q`}>{t('Your question (optional)')}</label>
          <textarea
            id={`${uid}-q`}
            name="question"
            rows={3}
            placeholder={t('For example: home loan, parking, when can I visit')}
            readOnly={sending}
            value={answers.question}
            onChange={(e) => change({ question: e.target.value })}
            {...describe('question')}
          />
          {message('question')}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-d`}>{t('Preferred visit date (optional)')}</label>
          <input
            id={`${uid}-d`}
            name="visitDate"
            type="date"
            min={localToday()}
            readOnly={sending}
            value={answers.visitDate}
            onChange={(e) => change({ visitDate: e.target.value })}
            {...describe('visitDate')}
          />
          {message('visitDate')}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-t`}>{t('Time of day')}</label>
          <select
            id={`${uid}-t`}
            name="visitTime"
            disabled={sending}
            value={answers.visitTime}
            onChange={(e) => change({ visitTime: e.target.value as VisitTime })}
          >
            {Object.entries(VISIT_TIMES).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
        </div>
        <div className="field field--wide">
          <label className="consent">
            <input
              name="consent"
              type="checkbox"
              required
              checked={answers.consent}
              onChange={(e) => !sending && change({ consent: e.target.checked })}
              {...describe('consent')}
            />
            <span>
              {flats.length
                ? t('{company} may use my name and phone number to call or message me about these flats.', { company: project.developer.name })
                : t('{company} may use my name and phone number to call or message me about flats in {place}.', { company: project.developer.name, place: project.name })}
            </span>
          </label>
          {message('consent')}
        </div>
      </div>

      <button type="submit" className="btn btn--primary enquiry__send" aria-disabled={sending}>
        {sending ? t('Sending…') : unsent?.reason === 'failed' ? t('Try again') : t('Send enquiry')}
      </button>

      {unsent && unsent.lead.flats.join() === flats.join() && <NotSent {...unsent} />}
    </form>
  )
}

function NotSent({ reason, lead }: { reason: 'demo' | 'failed'; lead: Lead }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const id = useId()
  useEffect(() => ref.current?.focus(), [])
  return (
    <section className="not-sent" aria-labelledby={id}>
      <h2 id={id} ref={ref} tabIndex={-1}>
        {reason === 'demo' ? t('Not sent: the enquiry form isn’t connected yet') : t('Not sent')}
      </h2>
      {reason === 'demo' ? (
        <>
          <p>{t('Nobody has received your enquiry. Please call us instead.')}</p>
          <CallLinks />
          <p>{t('Once the form is connected, this is what it would send:')}</p>
          <dl className="facts">
            <Row name={t('Name')}>{lead.name}</Row>
            <Row name={t('Phone')}>{lead.phone}</Row>
            <Row name={t('Flats')}>{lead.flats.join(', ') || t('General enquiry')}</Row>
            {lead.question && <Row name={t('Question')}>{lead.question}</Row>}
            <Row name={t('Visit')}>
              {lead.visitDate ? new Date(`${lead.visitDate}T00:00`).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : t('No date chosen')},{' '}
              {t(VISIT_TIMES[lead.visitTime]).toLowerCase()}
            </Row>
          </dl>
        </>
      ) : (
        <>
          <p>{t('We could not confirm that your enquiry reached us. What you typed is still here, so you can try again, or call us.')}</p>
          <CallLinks />
        </>
      )}
    </section>
  )
}

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  )
}
