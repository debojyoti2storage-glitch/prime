import { useSyncExternalStore } from 'react'

export const PHONE_QUERY = '(max-width: 700px)'

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(PHONE_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** True on phone-width screens; follows rotation and window resizing. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE_QUERY).matches)
}
