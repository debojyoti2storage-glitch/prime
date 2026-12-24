import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useStaff } from '../state/staff'

const WRONG = 'That password is not right. Please try again.'
const FAILED = 'This browser could not check the password. Please open the site in an up-to-date browser.'

/** The password boxes of the site: one for the prices, and one for changing bookings. */
export function StaffDialog() {
  const asking = useStaff((s) => s.asking)
  const waiting = useStaff((s) => (s.bookingPassword === null ? s.waiting : null))
  const { ask, signIn, confirm } = useStaff.getState()

  if (asking)
    return (
      <PasswordBox
        key="prices"
        title="For our staff"
        about="The staff password shows the prices."
        label="Password"
        button="Unlock"
        onCancel={() => ask(false)}
        onSubmit={async (password) => {
          const result = await signIn(password)
          return result === 'open' ? null : result === 'wrong' ? WRONG : FAILED
        }}
      />
    )
  if (waiting)
    return (
      <PasswordBox
        key="booking"
        title={`Mark flat ${waiting.flat} as ${waiting.status === 'sold' ? 'booked' : 'open'}`}
        about="Bookings have a password of their own. You give it once, until you lock or close this page."
        label="Booking password"
        button="Save"
        onCancel={() => void confirm(null)}
        // Anything but a wrong password closes the box, and the flat itself says how it went.
        onSubmit={async (password) => ((await confirm(password)) === 'password' ? WRONG : null)}
      />
    )
  return null
}

interface Box {
  title: string
  about: string
  label: string
  button: string
  onCancel: () => void
  /** What went wrong, or null when done. */
  onSubmit: (password: string) => Promise<string | null>
}

function PasswordBox({ title, about, label, button, onCancel, onSubmit }: Box) {
  const box = useRef<HTMLDialogElement>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  useEffect(() => {
    const dialog = box.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setSaid(null)
    setSaid(await onSubmit(password))
    setBusy(false)
  }

  return (
    <dialog ref={box} className="staff-dialog" aria-labelledby="staff-title" onCancel={onCancel}>
      <form onSubmit={(e) => void submit(e)}>
        <h2 id="staff-title">{title}</h2>
        <p className="muted">{about}</p>
        <label className="filter-field">
          {label}
          <input
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            autoFocus
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setSaid(null)
            }}
            aria-describedby="staff-said"
          />
        </label>
        <p id="staff-said" className="staff-dialog__said" role="alert">
          {said}
        </p>
        <div className="actions">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Checking…' : button}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  )
}
