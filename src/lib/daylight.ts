// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { bearingToWorld } from './compass'

export const TIMES = ['day', 'evening', 'night'] as const
export type TimeOfDay = (typeof TIMES)[number]

export const timeAt = (hour: number): TimeOfDay => (hour < 6 || hour >= 19 ? 'night' : hour >= 17 ? 'evening' : 'day')

export const isDark = (time: TimeOfDay): boolean => time !== 'day'

const SUN: Record<TimeOfDay, { bearing: number; altitude: number }> = {
  day: { bearing: 176, altitude: 40 },
  evening: { bearing: 278, altitude: 5 },
  night: { bearing: 310, altitude: 8.5 },
}

export function sunDirection(time: TimeOfDay, roadBearing: number): [number, number, number] {
  const { bearing, altitude } = SUN[time]
  const [x, z] = bearingToWorld(bearing, roadBearing)
  const a = (altitude * Math.PI) / 180
  return [x * Math.cos(a), Math.sin(a), z * Math.cos(a)]
}

export interface Look {
  zenith: string
  horizon: string
  glow: string
  glowStrength: number
  clouds: string
  cover: number
  shade: string
  disc: string
  discSize: number
  stars: number
  skyLight: string
  groundLight: string
  ambient: number
  sun: string
  sunlight: number
  shadows: boolean
  lamps: number
  indoors: number
  exposure: number
  bloom: number
  crisp: number
  openAir: number
}

export const LOOKS: Record<TimeOfDay, Look> = {
  day: {
    zenith: '#1250a4', horizon: '#d6e4f0', glow: '#fff3da', glowStrength: 0.35, clouds: '#ffffff', cover: 0.6,
    shade: '#9fb1ca', disc: '#fffdf2', discSize: 0.02, stars: 0,
    skyLight: '#c3d8f7', groundLight: '#c9bda9', ambient: 1.15,
    sun: '#ffe8cc', sunlight: 4, shadows: true, lamps: 0, indoors: 1,
    exposure: 0.8, bloom: 0.18, crisp: 1, openAir: 3,
  },
  evening: {
    zenith: '#1a3a80', horizon: '#e3b08a', glow: '#ffa35c', glowStrength: 0.4, clouds: '#ffc4a0', cover: 0.57,
    shade: '#7c6f94', disc: '#fff1cf', discSize: 0.022, stars: 0,
    skyLight: '#d5dcf5', groundLight: '#c0a080', ambient: 1.45,
    sun: '#ffb68a', sunlight: 0.7, shadows: false, lamps: 1, indoors: 0.3,
    exposure: 0.85, bloom: 0.5, crisp: 0.9, openAir: 1.7,
  },
  night: {
    zenith: '#060c22', horizon: '#26304f', glow: '#7f97d0', glowStrength: 0.3, clouds: '#7384b0', cover: 0.5,
    shade: '#2a3558', disc: '#fff4da', discSize: 0.021, stars: 1,
    skyLight: '#8298d2', groundLight: '#2f2d38', ambient: 0.8,
    sun: '#a9bdf0', sunlight: 0.35, shadows: false, lamps: 1.1, indoors: 0.12,
    exposure: 1, bloom: 0.6, crisp: 0, openAir: 1,
  },
}

function chance(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

export function isLit(home: string, window: number): boolean {
  return chance(`home ${home}`) < 0.72 && chance(`${home}/${window}`) < 0.75
}
