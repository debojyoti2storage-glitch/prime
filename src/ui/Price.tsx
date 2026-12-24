import { project } from '../data'
import type { Unit } from '../data/schema'
import { formatINR } from '../lib/format'
import { useStaff } from '../state/staff'

/** A flat's price; blurred until staff open the lock. What lies under the blur is a stand-in, not the price. */
export function Price({ unit }: { unit: Unit }) {
  if (!project.pricing.show || unit.price === null) return 'Price on request'
  if (unit.price !== 'locked') return formatINR(unit.price)
  return (
    <span className="price-hidden">
      <span className="price-hidden__blur" aria-hidden="true">
        ₹ 00.00 lakh
      </span>
      <span className="sr-only">Hidden. Ask us for the price.</span>
    </span>
  )
}

/** Opens the password box, for prices and bookings alike. */
export function StaffButton({ children }: { children: string }) {
  const ask = useStaff((s) => s.ask)
  return (
    <button type="button" className="btn staff-btn" onClick={() => ask(true)}>
      <span aria-hidden="true">🔒</span> {children}
    </button>
  )
}
