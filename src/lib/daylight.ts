/** How the scene is lit by day and in the evening. Colours and strengths only; drawing is in src/three. */
import { bearingToWorld } from './compass'

export type TimeOfDay = 'day' | 'evening'

/** Where the light comes from: compass bearing and height above the horizon, degrees. */
const SUN: Record<TimeOfDay, { bearing: number; altitude: number }> = {
  day: { bearing: 169, altitude: 49 },
  evening: { bearing: 262, altitude: 3 },
}

/** Unit vector towards the sun in the 3D world. */
export function sunDirection(time: TimeOfDay, roadBearing: number): [number, number, number] {
  const { bearing, altitude } = SUN[time]
  const [x, z] = bearingToWorld(bearing, roadBearing)
  const a = (altitude * Math.PI) / 180
  return [x * Math.cos(a), Math.sin(a), z * Math.cos(a)]
}

export interface Look {
  zenith: string
  /** Also the colour of the haze, so that land and sky meet without a line. */
  horizon: string
  /** Glow round the sun, and how strong it is. */
  glow: string
  glowStrength: number
  skyLight: string
  groundLight: string
  ambient: number
  sun: string
  sunlight: number
  /** Sharp shadows, only while the sun is up. */
  shadows: boolean
  /** Strength of lamps in rooms, windows and shops. */
  lamps: number
  /** How much of the light outside reaches a room, compared with the day. */
  indoors: number
}

export const LOOKS: Record<TimeOfDay, Look> = {
  day: {
    zenith: '#6fa6dc', horizon: '#dfe9f1', glow: '#fff3da', glowStrength: 0.3,
    skyLight: '#f4f8ff', groundLight: '#cfc6b6', ambient: 1.3,
    sun: '#fff1dc', sunlight: 2.7, shadows: true, lamps: 0, indoors: 1,
  },
  evening: {
    zenith: '#33497a', horizon: '#b3a3a8', glow: '#ffb27c', glowStrength: 0.85,
    skyLight: '#b9bfd0', groundLight: '#6d6560', ambient: 1.45,
    sun: '#ffb68a', sunlight: 0.7, shadows: false, lamps: 1, indoors: 0.3,
  },
}

/** A fixed number from 0 to 1 for a piece of text. */
function chance(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

/** Which windows glow in the evening. For looks only: it says nothing about who lives there. */
export function isLit(home: string, window: number): boolean {
  return chance(`home ${home}`) < 0.72 && chance(`${home}/${window}`) < 0.75
}
