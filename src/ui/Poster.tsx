import { PHONE_QUERY } from '../lib/usePhone'

/** A ready-made picture of the building, shown until the 3D view can take over. The same as in scripts/pages.ts. */
export function Poster({ leaving = false }: { leaving?: boolean }) {
  const base = import.meta.env.BASE_URL
  return (
    <picture className={`poster${leaving ? ' is-leaving' : ''}`}>
      <source media={PHONE_QUERY} srcSet={`${base}poster/phone.webp`} />
      <img src={`${base}poster/wide.webp`} alt="" fetchPriority="high" />
    </picture>
  )
}
