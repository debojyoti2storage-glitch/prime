import { create } from 'zustand'
import type { TimeOfDay } from '../lib/daylight'

interface HoverState {
  id: string
  /** Pointer position in CSS pixels, for the hover card. */
  x: number
  y: number
}

interface UiState {
  hover: HoverState | null
  setHover: (hover: HoverState | null) => void
  /** Shared by the building and the rooms, so an evening visit stays an evening visit. */
  time: TimeOfDay
  setTime: (time: TimeOfDay) => void
}

export const useUi = create<UiState>((set) => ({
  hover: null,
  setHover: (hover) => set({ hover }),
  time: 'day',
  setTime: (time) => set({ time }),
}))
