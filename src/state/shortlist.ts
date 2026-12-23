import { create } from 'zustand'
import { flatsFromParam, toggled } from '../lib/shortlist'

const KEY = 'shyam-residency-2b.shortlist'

/** Saved in this browser only. Reading or writing can be blocked (private windows), and that is fine. */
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
    // The shortlist still works until the page is closed.
  }
  return ids
}

export const useShortlist = create<{ ids: string[]; toggle: (id: string) => void; clear: () => void; restore: (ids: string[]) => void }>((set, get) => ({
  ids: load(),
  toggle: (id) => set({ ids: save(toggled(get().ids, id)) }),
  clear: () => set({ ids: save([]) }),
  /** Puts back flats that were just cleared, ahead of any saved since. */
  restore: (ids) => set({ ids: save([...new Set([...ids, ...get().ids])]) }),
}))

// Follow another tab of this site. Only read here: writing back would let two tabs overwrite each other.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    // A null key means the whole storage was cleared.
    if (e.key === KEY || e.key === null) useShortlist.setState({ ids: load() })
  })
}
