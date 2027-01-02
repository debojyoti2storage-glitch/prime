// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { create } from 'zustand'
import { flatsFromParam, toggled } from '../lib/shortlist'

const KEY = 'shyam-residency-2b.shortlist'

function load(): string[] {
  try {
    return flatsFromParam(localStorage.getItem(KEY))
  } catch {
    return []
  }
}

function save(ids: string[]): string[] {
  try {
    localStorage.setItem(KEY, ids.join(','))
  } catch {
  }
  return ids
}

export const useShortlist = create<{ ids: string[]; toggle: (id: string) => void; clear: () => void; restore: (ids: string[]) => void }>((set, get) => ({
  ids: load(),
  toggle: (id) => set({ ids: save(toggled(get().ids, id)) }),
  clear: () => set({ ids: save([]) }),
  restore: (ids) => set({ ids: save([...new Set([...ids, ...get().ids])]) }),
}))

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) useShortlist.setState({ ids: load() })
  })
}
