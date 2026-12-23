import { project } from '../data'
import type { Unit } from '../data/schema'

/** The current booking offer, shown only when one of these flats is available and of the offer's type. */
export function OfferNote({ flats }: { flats: Unit[] }) {
  const { offer } = project
  if (!offer?.show || !flats.some((u) => u.status === 'available' && u.type === offer.type)) return null
  return (
    <p className="offer">
      <span className="offer__label">Offer:</span> {offer.text}. <span className="offer__terms">{offer.terms}.</span>
    </p>
  )
}
