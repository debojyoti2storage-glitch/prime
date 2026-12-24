import { useEffect, useRef, useState, type FormEvent } from 'react'
import { bookingsUrl } from '../lib/env'
import { useStaff } from '../state/staff'

/** The one password box of the site. */
export function StaffDialog() {
  const asking = useStaff((s) => s.asking)
  return asking ? <PasswordBox /> : null
}

function PasswordBox() {
  const { ask, signIn } = useStaff.getState()
  const box = useRef<HTMLDialogElement>(null)
  const [password, setPassword] = useState('')
  const [state, setState] = useState<'ready' | 'busy' | 'wrong' | 'failed'>('ready')
  useEffect(() => {
    const dialog = box.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setState('busy')
    const result = await signIn(password)
    if (result !== 'open') setState(result)
  }

  return (
    <dialog ref={box} className="staff-dialog" aria-labelledby="staff-title" onClose={() => ask(false)}>
      <form onSubmit={(e) => void submit(e)}>
        <h2 id="staff-title">For our staff</h2>
        <p className="muted">{bookingsUrl ? 'The password shows prices and lets you mark flats as booked or open.' : 'The password shows the prices.'}</p>
        <label className="filter-field">
          Password
          <input
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            autoFocus
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setState('ready')
            }}
            aria-describedby="staff-said"
          />
        </label>
        <p id="staff-said" className="staff-dialog__said" role="alert">
          {state === 'wrong' && 'That password is not right. Please try again.'}
          {state === 'failed' && 'This browser could not check the password. Please open the site in an up-to-date browser.'}
        </p>
        <div className="actions">
          <button type="submit" className="btn btn--primary" disabled={state === 'busy'}>
            {state === 'busy' ? 'Checking…' : 'Unlock'}
          </button>
          <button type="button" className="btn" onClick={() => ask(false)}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  )
}
