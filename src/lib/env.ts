// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useState } from 'react'
import { project } from '../data'

export const bookingsUrl: string | null = (import.meta.env.VITE_BOOKINGS_URL as string | undefined) ?? project.bookings.endpoint

export const leadsUrl: string | null = (import.meta.env.VITE_BOOKINGS_URL as string | undefined) ?? project.leads.endpoint

let probed: { webgl: boolean; software: boolean } | undefined
function graphics() {
  if (probed) return probed
  probed = { webgl: false, software: false }
  try {
    const known = sessionStorage.getItem('graphics')
    if (known) return (probed = { webgl: true, software: known === 'software' })
    const gl = document.createElement('canvas').getContext('webgl2')
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
      probed = { webgl: true, software: /swiftshader|basic render|llvmpipe|software/i.test(name) }
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      sessionStorage.setItem('graphics', probed.software ? 'software' : 'chip')
    }
  } catch {
  }
  return probed
}

export function hasWebGL(): boolean {
  return !new URLSearchParams(window.location.search).has('no3d') && graphics().webgl
}

export const painted = () =>
  new Promise<void>((done) => {
    requestAnimationFrame(() => setTimeout(done))
    setTimeout(done, 200)
  })

export function useWebGL(): boolean {
  const [can, setCan] = useState(() => !new URLSearchParams(window.location.search).has('no3d') && 'WebGL2RenderingContext' in window)
  useEffect(() => {
    void painted().then(() => setCan(hasWebGL()))
  }, [])
  return can
}

export function siteRoot(): string {
  return window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, '')
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function needsLiteGraphics(): boolean {
  const forced = new URLSearchParams(window.location.search).get('quality')
  return forced ? forced === 'lite' : graphics().software
}
