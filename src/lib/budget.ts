/** How much a device is asked to draw, so that phones and big screens both stay smooth. */
const MAX_PIXELS = 4_200_000

export function drawBudget({ width, height, ratio, lite }: { width: number; height: number; ratio: number; lite: boolean }) {
  // Without a graphics chip the processor draws every dot.
  if (lite) return { sharp: 1, shadow: 2048 }
  const small = Math.min(width, height) < 600
  const sharp = Math.min(ratio, small ? 1.75 : 2, Math.max(0.5, Math.sqrt(MAX_PIXELS / (width * height))))
  return { sharp, shadow: small ? 2048 : 4096 }
}

export interface Sharpness {
  /** Share of the full sharpness to draw with while the view moves. */
  scale: number
  /** Slow frames in a row. */
  slow: number
}
export const STEADY: Sharpness = { scale: 1, slow: 0 }

/** `ms` is the time since the last frame. Longer than half a second is a pause, not a slow frame. */
export function nextSharpness(s: Sharpness, ms: number): Sharpness {
  if (ms > 500) return s
  if (ms < 36) return s.slow ? { ...s, slow: s.slow - 1 } : s
  if (s.slow < 4) return { ...s, slow: s.slow + 1 }
  return { scale: Math.max(0.5, s.scale * 0.8), slow: 0 }
}
