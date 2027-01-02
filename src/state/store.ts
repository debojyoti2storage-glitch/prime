// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useMemo } from 'react'
import { create } from 'zustand'
import { TIMES, timeAt, type TimeOfDay } from '../lib/daylight'
import { lookIn, type Weather } from '../lib/weather'

interface HoverState {
  id: string
  x: number
  y: number
}

interface UiState {
  hover: HoverState | null
  setHover: (hover: HoverState | null) => void
  time: TimeOfDay
  setTime: (time: TimeOfDay) => void
  weather: Weather | null
  showStatus: boolean
  setShowStatus: (showStatus: boolean) => void
  furnished: boolean
  setFurnished: (furnished: boolean) => void
}

function firstTime(): TimeOfDay {
  if (typeof location === 'undefined') return 'day'
  const asked = new URLSearchParams(location.search).get('time')
  return TIMES.find((t) => t === asked) ?? (navigator.webdriver ? 'day' : timeAt(new Date().getHours()))
}

export const useUi = create<UiState>((set) => ({
  hover: null,
  setHover: (hover) => set({ hover }),
  time: firstTime(),
  setTime: (time) => set({ time }),
  weather: null,
  showStatus: false,
  setShowStatus: (showStatus) => set({ showStatus }),
  furnished: true,
  setFurnished: (furnished) => set({ furnished }),
}))

export function useLook() {
  const time = useUi((s) => s.time)
  const weather = useUi((s) => s.weather)
  return useMemo(() => lookIn(time, weather), [time, weather])
}
