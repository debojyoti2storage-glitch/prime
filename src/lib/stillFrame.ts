/**
 * Plan for the realistic picture drawn while nothing moves: many ordinary pictures, each lit from one
 * point of the sun or one spot of the sky, averaged. Shadows turn soft and corners darken as in a photo.
 */
type Vec3 = [number, number, number]

export interface Sample {
  /** Strength of the sun in this picture, against its ordinary strength. */
  sun: number
  /** Strength of a light from `ray`, against the light a surface facing up gets from the whole sky. */
  sky: number
  ray: Vec3
  /** Added to the sun's direction, because the sun is not a point. */
  wobble: Vec3
  /** Shift of the picture in pixels, which smooths edges. */
  shift: [number, number]
}

/** One picture in four is for the sun, the rest for the sky. */
const SUN_EVERY = 4
const SUN_SIZE = 0.011

const part = (x: number) => x - Math.floor(x)

export function samplePlan(count: number): Sample[] {
  return Array.from({ length: count }, (_, i) => {
    const turn = Math.floor(i / SUN_EVERY)
    const isSun = i % SUN_EVERY === 0
    // Numbers that fill a square evenly however early one stops.
    const k = isSun ? turn : i - turn - 1
    const u = part(0.5 + k * 0.7548776662466927)
    const v = part(0.5 + k * 0.5698402909980532)
    const angle = v * Math.PI * 2
    const flat = Math.sqrt(1 - u * u)
    const r = SUN_SIZE * Math.sqrt(u)
    return {
      sun: isSun ? SUN_EVERY : 0,
      // An even spread over the sky meets a flat surface at one half on average.
      sky: isSun ? 0 : (2 * SUN_EVERY) / (SUN_EVERY - 1),
      ray: isSun ? [0, 1, 0] : [Math.cos(angle) * flat, u, Math.sin(angle) * flat],
      wobble: isSun ? [Math.cos(angle) * r, Math.sin(angle * 2) * r * 0.5, Math.sin(angle) * r] : [0, 0, 0],
      shift: [part(0.5 + i * 0.7548776662466927) - 0.5, part(0.5 + i * 0.5698402909980532) - 0.5],
    }
  })
}

/** Whether the finer picture is finished, for the review pictures only. */
export const stillProgress = { done: false }
