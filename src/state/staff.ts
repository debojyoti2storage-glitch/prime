// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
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
  units: Unit[]
  statuses: Statuses
  stale: boolean
  prices: Prices | null
  bookingPassword: string | null
  asking: boolean
  waiting: { flat: string; status: Status } | null
  saves: Record<string, SaveState>
  ask: (asking: boolean) => void
  signIn: (password: string) => Promise<'open' | 'wrong' | 'failed'>
  lockAgain: () => void
  refresh: () => Promise<void>
  mark: (flat: string, status: Status) => Promise<void>
  confirm: (password: string | null) => Promise<SaveState | null>
}

export const useStaff = create<StaffState>((set, get) => ({
  units,
  statuses: {},
  stale: false,
  prices: null,
  bookingPassword: null,
  asking: false,
  waiting: null,
  saves: {},
  ask: (asking) => set({ asking }),

  signIn: async (password) => {
    try {
      const prices = readPrices(await unlock(password, locked))
      if (!prices) return 'wrong'
      set((s) => ({ prices, asking: false, units: liveUnits(s.statuses, prices) }))
      return 'open'
    } catch {
      return 'failed'
    }
  },

  lockAgain: () => {
    useFilters.getState().set({ maxPrice: null })
    set((s) => ({ prices: null, bookingPassword: null, waiting: null, saves: {}, units: liveUnits(s.statuses, null) }))
  },

  refresh: async () => {
    if (!bookingsUrl) return
    const before = get().statuses
    const statuses = await fetchStatuses(bookingsUrl)
    if (!statuses) return set({ stale: true })
    if (get().statuses === before) set((s) => ({ statuses, stale: false, units: liveUnits(statuses, s.prices) }))
  },

  mark: async (flat, status) => {
    const { bookingPassword, prices } = get()
    if (!bookingsUrl || !prices) return
    set({ waiting: { flat, status } })
    if (bookingPassword !== null) await get().confirm(bookingPassword)
  },

  confirm: async (password) => {
    const { waiting } = get()
    if (!bookingsUrl || !waiting || password === null) {
      set({ waiting: null })
      return null
    }
    const { flat, status } = waiting
    const say = (state: SaveState) => set((s) => ({ saves: { ...s.saves, [flat]: state } }))
    say('saving')
    const result = await saveStatus(bookingsUrl, { password, flat, status })
    if (result.ok) set((s) => ({ statuses: result.statuses, stale: false, units: liveUnits(result.statuses, s.prices) }))
    const said = result.ok ? 'saved' : result.error
    if (!get().prices) return null
    set(said === 'password' ? { bookingPassword: null } : { waiting: null, ...(result.ok ? { bookingPassword: password } : {}) })
    say(said)
    return said
  },
}))

export const useUnits = () => useStaff((s) => s.units)
export const useUnit = (id: string | undefined) => useStaff((s) => s.units.find((u) => u.id === id))
