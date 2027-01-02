// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { LOOKS, type Look, type TimeOfDay } from './daylight'

export interface Weather {
  cover: number
  rain: number
  mist: number
  thunder: boolean
}

export interface Hour {
  t: string
  clouds: number
  rain: number
  sky: string
}

const SAMPLES: Record<string, Weather> = {
  clear: { cover: 0, rain: 0, mist: 0, thunder: false },
  cloudy: { cover: 1, rain: 0, mist: 0, thunder: false },
  rain: { cover: 1, rain: 0.5, mist: 0.2, thunder: false },
  storm: { cover: 1, rain: 1, mist: 0.2, thunder: true },
  mist: { cover: 0.5, rain: 0, mist: 1, thunder: false },
}

const FILES: [string, RequestInit][] = [
  ['https://raw.githubusercontent.com/debojyoti2storage-glitch/prime/weather/weather.json', {}],
  ['https://api.github.com/repos/debojyoti2storage-glitch/prime/contents/weather.json?ref=weather', { headers: { Accept: 'application/vnd.github.raw+json' } }],
]

export function weatherAt(hours: Hour[], now: number): Weather | null {
  const hour = hours.find((h) => now >= Date.parse(h.t) && now < Date.parse(h.t) + 3_600_000)
  if (!hour || !Number.isFinite(hour.clouds) || !Number.isFinite(hour.rain)) return null
  const wet = hour.rain > 0 || /rain|sleet/.test(hour.sky)
  return {
    cover: Math.min(1, Math.max(0, hour.clouds / 100)),
    rain: wet ? Math.min(1, 0.25 + hour.rain / 6) : 0,
    mist: hour.sky.includes('fog') ? 1 : wet ? 0.2 : 0,
    thunder: hour.sky.includes('thunder'),
  }
}

export async function loadWeather(): Promise<Weather | null> {
  const asked = new URLSearchParams(location.search).get('weather')
  if (asked) return SAMPLES[asked] ?? null
  if (navigator.webdriver) return null
  for (const [url, init] of FILES) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) })
      if (!res.ok) continue
      return weatherAt(((await res.json()) as { hours: Hour[] }).hours, Date.now())
    } catch {
    }
  }
  return null
}

const GREY: Record<TimeOfDay, Pick<Look, 'zenith' | 'horizon' | 'clouds' | 'shade'>> = {
  day: { zenith: '#76828f', horizon: '#c2c9cf', clouds: '#dde1e5', shade: '#a9b2bb' },
  evening: { zenith: '#3a3c52', horizon: '#94858a', clouds: '#b0959a', shade: '#6f6475' },
  night: { zenith: '#0f131f', horizon: '#232a3e', clouds: '#48516a', shade: '#262d40' },
}

function mix(a: string, b: string, k: number): string {
  const part = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, '0')).join('')}`
}

export function lookIn(time: TimeOfDay, weather: Weather | null): Look & { haze: number } {
  const look = LOOKS[time]
  if (!weather) return { ...look, haze: 1 }
  const { cover, rain, mist } = weather
  const dull = Math.min(1, Math.max(0, (cover - 0.6) / 0.4) * 0.75 + rain * 0.25 + mist * 0.4)
  const grey = GREY[time]
  return {
    ...look,
    zenith: mix(look.zenith, grey.zenith, dull),
    horizon: mix(look.horizon, grey.horizon, dull),
    clouds: mix(look.clouds, grey.clouds, dull),
    shade: mix(look.shade, grey.shade, dull),
    cover: cover < 0.6 ? 0.44 + cover * 0.25 : 0.59 + (cover - 0.6) * 0.65,
    glowStrength: look.glowStrength * (1 - 0.85 * dull),
    stars: look.stars * (1 - dull),
    crisp: look.crisp * (1 - dull),
    discSize: dull > 0.5 ? 1e-4 : look.discSize,
    sunlight: look.sunlight * (1 - 0.75 * dull),
    indoors: look.indoors * (1 - 0.25 * dull),
    haze: Math.max(0.45, 1 - 0.55 * mist - 0.2 * rain),
  }
}
