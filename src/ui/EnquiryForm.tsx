import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { project } from '../data'
import { leadsUrl } from '../lib/env'
import { checkLead, cleanPhone, NAME_MAX, submitLead, VISIT_TIMES, type Lead, type LeadForm, type VisitTime } from '../lib/enquiry'
import { CallLinks } from './ContactButtons'

type Answers = Omit<LeadForm, 'flats'>
type Errors = ReturnType<typeof checkLead>

const EMPTY: Answers = { name: '', phone: '', visitDate: '', visitTime: 'any', question: '', consent: false }
const FIELD_ORDER = ['name', 'phone', 'question', 'visitDate', 'consent'] as const

/** Today as yyyy-mm-dd where the visitor is (toISOString would give the date in London). */
function localToday(): string {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

/** `flats` are ids. What is typed stays in this component: it is never stored. */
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
    // A message goes away when its field is fixed; new ones appear only on sending.
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([field]) => field in still)))
    setUnsent(null)
  }

  async function send(e: FormEvent) {
    e.preventDefault()
    if (busy.current) return
    const field = (name: string) => form.current?.elements.namedItem(name) as HTMLInputElement | null
    const found = checkLead({ ...answers, flats }, localToday())
    // A half-typed date reads as empty; say so instead of dropping it.
    if (field('visitDate')?.validity.badInput) found.visitDate = 'Please complete the date, or clear it.'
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
          <strong>Demo: this form does not send anything yet.</strong> To reach us, please {project.contacts.whatsapp ? 'call or use WhatsApp' : 'call'}.
        </p>
      )}

      {/* Answers cannot change while they are being sent, so what is shown is what was sent. */}
      <div className="enquiry__fields">
        <div className="field">
          <label htmlFor={`${uid}-n`}>Your name</label>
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
          <label htmlFor={`${uid}-p`}>Phone number</label>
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
          <label htmlFor={`${uid}-q`}>Your question (optional)</label>
          <textarea
            id={`${uid}-q`}
            name="question"
            rows={3}
            placeholder="For example: home loan, parking, when can I visit"
            readOnly={sending}
            value={answers.question}
            onChange={(e) => change({ question: e.target.value })}
            {...describe('question')}
          />
          {message('question')}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-d`}>Preferred visit date (optional)</label>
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
          <label htmlFor={`${uid}-t`}>Time of day</label>
          <select
            id={`${uid}-t`}
            name="visitTime"
            disabled={sending}
            value={answers.visitTime}
            onChange={(e) => change({ visitTime: e.target.value as VisitTime })}
          >
            {Object.entries(VISIT_TIMES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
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
              {project.developer.name} may use my name and phone number to call or message me about{' '}
              {flats.length ? 'these flats' : `flats in ${project.name}`}.
            </span>
          </label>
          {message('consent')}
        </div>
      </div>

      {/* aria-disabled, not disabled: a disabled button would lose the keyboard focus. */}
      <button type="submit" className="btn btn--primary enquiry__send" aria-disabled={sending}>
        {sending ? 'Sending…' : unsent?.reason === 'failed' ? 'Try again' : 'Send enquiry'}
      </button>

      {/* Changing the chosen flats makes the result out of date, so it goes. */}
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
        {reason === 'demo' ? <>Not sent: the enquiry form isn&rsquo;t connected yet</> : 'Not sent'}
      </h2>
      {reason === 'demo' ? (
        <>
          <p>Nobody has received your enquiry. Please call us instead.</p>
          <CallLinks />
          <p>Once the form is connected, this is what it would send:</p>
          <dl className="facts">
            <Row name="Name">{lead.name}</Row>
            <Row name="Phone">{lead.phone}</Row>
            <Row name="Flats">{lead.flats.join(', ') || 'General enquiry'}</Row>
            {lead.question && <Row name="Question">{lead.question}</Row>}
            <Row name="Visit">
              {lead.visitDate ? new Date(`${lead.visitDate}T00:00`).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : 'No date chosen'},{' '}
              {VISIT_TIMES[lead.visitTime].toLowerCase()}
            </Row>
          </dl>
        </>
      ) : (
        <>
          <p>We could not confirm that your enquiry reached us. What you typed is still here, so you can try again, or call us.</p>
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
