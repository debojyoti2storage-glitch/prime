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
  /** Colour the whole building by status. Off, it shows its real paint; a chosen floor is always coloured. */
  showStatus: boolean
  setShowStatus: (showStatus: boolean) => void
  /** Rooms with example furniture, or as handed over: empty. */
  furnished: boolean
  setFurnished: (furnished: boolean) => void
}

export const useUi = create<UiState>((set) => ({
  hover: null,
  setHover: (hover) => set({ hover }),
  time: 'day',
  setTime: (time) => set({ time }),
  showStatus: false,
  setShowStatus: (showStatus) => set({ showStatus }),
  furnished: true,
  setFurnished: (furnished) => set({ furnished }),
}))
