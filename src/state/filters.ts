import { create } from 'zustand'
import { NO_FILTERS, type Filters } from '../lib/filters'

/** One set of filters for the 3D view and the list, so moving between them keeps the choice. */
export const useFilters = create<{ filters: Filters; set: (change: Partial<Filters>) => void; clear: () => void }>((set) => ({
  filters: NO_FILTERS,
  set: (change) => set((s) => ({ filters: { ...s.filters, ...change } })),
  clear: () => set({ filters: NO_FILTERS }),
}))
