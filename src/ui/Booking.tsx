import type { Unit } from '../data/schema'
import { bookingsUrl } from '../lib/env'
import { STATUS_LABEL } from '../lib/format'
import { useStaff, type SaveState } from '../state/staff'
import { StaffButton } from './Price'

const SAID: Record<SaveState, string> = {
  saving: 'Saving…',
  saved: '✓ Saved for everyone',
  password: 'Not saved: the booking list did not accept the password.',
  wait: 'Not saved: too many wrong passwords. Please try again in 10 minutes.',
  failed: 'Not saved. Check the internet connection and try again.',
}

/** Marks a flat as booked or open. Only drawn for staff who have given the password. */
export function BookingSwitch({ unit }: { unit: Unit }) {
  const state = useStaff((s) => s.saves[unit.id])
  const mark = useStaff((s) => s.mark)
  if (!bookingsUrl) return null
  return (
    <span className="booking">
      <span className="booking__choice" role="group" aria-label={`Flat ${unit.id}`}>
        {(['available', 'sold'] as const).map((status) => (
          <button
            key={status}
            type="button"
            className="booking__btn"
            aria-pressed={unit.status === status}
            disabled={state === 'saving'}
            onClick={() => unit.status !== status && void mark(unit.id, status)}
          >
            {status === 'sold' ? 'Booked' : 'Open'}
          </button>
        ))}
      </span>
      <span className="booking__said" role="status">
        {state && SAID[state]}
      </span>
    </span>
  )
}

/** Staff corner of the flat details. */
export function BookingPanel({ unit }: { unit: Unit }) {
  const open = useStaff((s) => s.password !== null)
  if (!open) return <StaffButton>{bookingsUrl ? 'Staff: price and booking' : 'Staff: show price'}</StaffButton>
  return (
    <section className="booking-panel" aria-label="For our staff">
      {bookingsUrl ? (
        <>
          <strong>Mark this flat</strong>
          <BookingSwitch unit={unit} />
          <p className="fine">Customers see a booked flat as “{STATUS_LABEL.sold}”.</p>
        </>
      ) : (
        <p className="fine">Marking flats as booked starts working once the booking list is connected.</p>
      )}
      <LockButton />
    </section>
  )
}

export function LockButton() {
  const lockAgain = useStaff((s) => s.lockAgain)
  return (
    <button type="button" className="btn" onClick={lockAgain}>
      Lock again
    </button>
  )
}

/** Above the list: the way in for staff, and the way out. */
export function StaffBar() {
  const open = useStaff((s) => s.password !== null)
  if (!open)
    return (
      <div className="staff-bar">
        <p className="muted">Ask us for prices: we will gladly send them.</p>
        <StaffButton>{bookingsUrl ? 'Staff: prices and bookings' : 'Staff: show prices'}</StaffButton>
      </div>
    )
  return (
    <div className="staff-bar staff-bar--open">
      <p>
        <strong>Staff view.</strong>{' '}
        {bookingsUrl ? 'Prices are visible, and each flat can be marked as booked or open.' : 'Prices are visible. Marking flats as booked starts working once the booking list is connected.'}
      </p>
      <LockButton />
    </div>
  )
}

/** Shown when the shared list could not be read, so nobody relies on an old status. */
export function StaleNote() {
  const stale = useStaff((s) => s.stale)
  if (!stale) return null
  return (
    <p className="notice" role="status">
      The latest availability could not be loaded. Please confirm with us that a flat is still free.
    </p>
  )
}
