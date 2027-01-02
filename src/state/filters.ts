// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { create } from 'zustand'
import { NO_FILTERS, type Filters } from '../lib/filters'

export const useFilters = create<{ filters: Filters; set: (change: Partial<Filters>) => void; clear: () => void }>((set) => ({
  filters: NO_FILTERS,
  set: (change) => set((s) => ({ filters: { ...s.filters, ...change } })),
  clear: () => set({ filters: NO_FILTERS }),
}))
