// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { UnitType } from '../data/schema'
import { festiveRoom } from '../festive/room'
import { Trimmings, solidsOf, starsOf } from '../festive/shapes'
import { partsOf, staying } from './flatShapes'
import { kept } from './keptShapes'
import { buildMeshes } from './partGeometry'

export const surfaces = (type: UnitType, open: boolean, furnished: boolean, festive: boolean, lite: boolean) =>
  kept(`flat-${type.id}`, ['surfaces', open, furnished, festive, lite].join('-'), () => [...buildMeshes(staying(partsOf(type, open, furnished, festive)), lite)])

export const trimmings = (type: UnitType, open: boolean, cut: number, lite: boolean) =>
  kept(`flat-${type.id}`, `festive-${open}-${cut}-${lite}`, () => {
    const { trees, garlands, threads, wreaths, hangers, poinsettias, planters } = festiveRoom(type)
    const t = new Trimmings(5)
    for (const { x, z, r, h } of trees) t.tree(x, 0.015, z, r, h, { bulbs: h > 1.4 ? 130 : 45 })
    for (const g of garlands) t.garland(g.from, g.to, g.sag, g.thick, g.out, g.baubles)
    for (const { at, drop, turn } of hangers) {
      t.stars.push({ at: [at[0], at[1] - drop - 0.06, at[2]], r: 0.075, turn })
      t.lights.push({ at: [at[0] + Math.sin(turn) * 0.03, at[1] - drop - 0.06, at[2] + Math.cos(turn) * 0.03], colour: '#ffbf5e' })
      t.cord(at, drop)
    }
    for (const { at, s } of poinsettias) t.poinsettia(at, s)
    if (!open || cut > 1.8) {
      for (const w of wreaths) t.wreath(w.at, w.r, w.out)
      for (const { at } of planters) t.planter(at)
      for (const { at, drop } of threads) t.thread(at, drop)
    }
    return { twigs: t.twigs.build(), solids: solidsOf(t, lite), stars: starsOf(t.stars), lights: t.lights }
  })
