import { create } from 'zustand'

/** Compass bearing the 3D camera looks along, in degrees; null until it has drawn. CompassTracker.tsx keeps it up to date. */
export const useCompass = create<{ bearing: number | null }>(() => ({ bearing: null }))
