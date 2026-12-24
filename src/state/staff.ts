import { create } from 'zustand'
import locked from '../../data/prices.locked.json'
import { units } from '../data'
import type { Status, Unit } from '../data/schema'
import { fetchStatuses, saveStatus, type SaveError, type Statuses } from '../lib/bookings'
import { bookingsUrl } from '../lib/env'
import { liveUnits, readPrices, type Prices } from '../lib/liveUnits'
import { unlock } from '../lib/lockbox'
import { useFilters } from './filters'

export type SaveState = 'saving' | 'saved' | SaveError

interface StaffState {
  /** Every flat with its newest status, and its price while the lock is open. */
  units: Unit[]
  statuses: Statuses
  /** The shared booking list could not be read. */
  stale: boolean
  /** Kept in memory only, so closing or reloading the page locks everything again. */
  password: string | null
  prices: Prices | null
  asking: boolean
  saves: Record<string, SaveState>
  ask: (asking: boolean) => void
  signIn: (password: string) => Promise<'open' | 'wrong' | 'failed'>
  lockAgain: () => void
  refresh: () => Promise<void>
  mark: (flat: string, status: Status) => Promise<void>
}

export const useStaff = create<StaffState>((set, get) => ({
  units,
  statuses: {},
  stale: false,
  password: null,
  prices: null,
  asking: false,
  saves: {},
  ask: (asking) => set({ asking }),

  signIn: async (password) => {
    try {
      const prices = readPrices(await unlock(password, locked))
      if (!prices) return 'wrong'
      set((s) => ({ password, prices, asking: false, units: liveUnits(s.statuses, prices) }))
      return 'open'
    } catch {
      return 'failed'
    }
  },

  lockAgain: () => {
    // Otherwise the filter would still give the prices away.
    useFilters.getState().set({ maxPrice: null })
    set((s) => ({ password: null, prices: null, saves: {}, units: liveUnits(s.statuses, null) }))
  },

  refresh: async () => {
    if (!bookingsUrl) return
    const before = get().statuses
    const statuses = await fetchStatuses(bookingsUrl)
    if (!statuses) return set({ stale: true })
    // A change saved in the meantime is newer than this answer.
    if (get().statuses === before) set((s) => ({ statuses, stale: false, units: liveUnits(statuses, s.prices) }))
  },

  mark: async (flat, status) => {
    const { password } = get()
    if (!bookingsUrl || password === null) return
    const say = (state: SaveState) => set((s) => ({ saves: { ...s.saves, [flat]: state } }))
    say('saving')
    const result = await saveStatus(bookingsUrl, { password, flat, status })
    if (result.ok) set((s) => ({ statuses: result.statuses, stale: false, units: liveUnits(result.statuses, s.prices) }))
    // Locked again while saving: nothing to report to a customer.
    if (get().password !== null) say(result.ok ? 'saved' : result.error)
  },
}))

/** All flats as they are now. Use this, not `units` from data, wherever a status or price is shown. */
export const useUnits = () => useStaff((s) => s.units)
export const useUnit = (id: string | undefined) => useStaff((s) => s.units.find((u) => u.id === id))
