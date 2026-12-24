import { project } from '../data'

/** Where the shared booking list is, or null while there is none. Browser tests name a list of their own. */
export const bookingsUrl: string | null = (import.meta.env.VITE_BOOKINGS_URL as string | undefined) ?? project.bookings.endpoint

/** Where the enquiry form sends to, or null in demo mode. */
export const leadsUrl: string | null = (import.meta.env.VITE_BOOKINGS_URL as string | undefined) ?? project.leads.endpoint

/** What the device can draw. Asked once, because opening a 3D context can take over a second. */
let probed: { webgl: boolean; software: boolean } | undefined
function graphics() {
  if (probed) return probed
  probed = { webgl: false, software: false }
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
      probed = { webgl: true, software: /swiftshader|basic render|llvmpipe|software/i.test(name) }
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch {
    // No 3D: the list and plans still work.
  }
  return probed
}

export function hasWebGL(): boolean {
  return !new URLSearchParams(window.location.search).has('no3d') && graphics().webgl
}

/** The site's own address without a slash at the end, including the folder it may be hosted in. */
export function siteRoot(): string {
  return window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, '')
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * True when 3D is drawn by the processor instead of a graphics chip, which is many times slower.
 * `?quality=full` or `?quality=lite` forces the choice for testing.
 */
export function needsLiteGraphics(): boolean {
  const forced = new URLSearchParams(window.location.search).get('quality')
  return forced ? forced === 'lite' : graphics().software
}
