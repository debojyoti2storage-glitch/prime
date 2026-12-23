import { describe, expect, it } from 'vitest'
import { PLATE_L, PLATE_W, ROOF_LEVEL, TOP_FLOOR, flatParts, glassBoxes, type WorldBox } from '../src/three/layout'
import { FINISH, ZONES, hoodBoxes, paneBoxes, pipeBoxes, plainPaneBoxes, plainRailingBoxes, plainWallBoxes, trimBoxes, wallBoxes } from '../src/three/facade'
import { units } from '../src/data'

const inside = (b: WorldBox, x: number, z: number, by = 0) => Math.abs(x - b.cx) < b.w / 2 - by && Math.abs(z - b.cz) < b.d / 2 - by

describe('facade', () => {
  it('leaves an opening in the wall at every window and balcony door, with the glass set back in it', () => {
    const panes = paneBoxes.slice(0, glassBoxes.length)
    expect(panes).toHaveLength(glassBoxes.length)
    for (let floor = 1; floor <= TOP_FLOOR; floor++) {
      const walls = wallBoxes.filter((w) => w.floor === floor)
      for (const p of panes.filter((x) => x.floor === floor)) {
        const here = walls.filter((w) => inside(w.box, p.box.cx, p.box.cz))
        expect(here.length, p.unitId).toBeGreaterThan(0)
        // Only the wall below and above; nothing at the height of the glass.
        expect(here.every((w) => w.bottom + w.height <= p.bottom + 1e-6 || w.bottom >= p.bottom + p.height - 1e-6), p.unitId).toBe(true)
        // Just outside the opening there is no wall at all.
        expect(walls.some((w) => inside(w.box, p.box.cx + p.out!.x * 0.16, p.box.cz + p.out!.z * 0.16)), p.unitId).toBe(false)
      }
    }
  })

  it('keeps the lighter look light, with the glass in front of the walls', () => {
    const triangles = 2 * plainWallBoxes.length * 12 + (trimBoxes(false).length + plainPaneBoxes.length + plainRailingBoxes.length) * 12 + 2 * hoodBoxes.length * 10
    expect(triangles).toBeLessThan(90_000)
    for (const p of plainPaneBoxes.slice(0, glassBoxes.length))
      expect(plainWallBoxes.some((w) => w.floor === p.floor && inside(w.box, p.box.cx, p.box.cz)), p.unitId).toBe(false)
  })

  it('covers the same ground as the plan of each flat, less the ducts', () => {
    units.forEach((u, i) => {
      const plan = flatParts.filter((p) => p.unit === i)
      expect(wallBoxes.filter((w) => w.unit === i && !plan.some((p) => inside(p.box, w.box.cx, w.box.cz, -0.03))), u.id).toEqual([])
    })
  })

  it('gives every part a floor, so that it lifts with it, and names the flat it hides with', () => {
    const ids = new Set(units.map((u) => u.id))
    const parts = [...trimBoxes(true), ...hoodBoxes, ...pipeBoxes, ...paneBoxes]
    const bad = parts.filter((b) => b.floor < 1 || b.floor > ROOF_LEVEL || (b.unitId !== '' && !ids.has(b.unitId)) || !(b.height > 0 && b.box.w > 0 && b.box.d > 0))
    expect(bad).toEqual([])
  })

  it('runs the violet piers without a gap from the parking to above the roof', () => {
    const piers = trimBoxes(false).filter((b) => b.finish === FINISH.violet && b.height > 1)
    for (let floor = 1; floor <= TOP_FLOOR; floor++) expect(piers.filter((p) => p.floor === floor).length, `${floor}`).toBeGreaterThanOrEqual(12)
    for (const p of piers) if (p.floor < ROOF_LEVEL) expect(p.bottom + p.height - (p.bottom + 3)).toBeCloseTo(0)
    expect(piers.some((p) => p.floor === ROOF_LEVEL)).toBe(true)
  })

  it('puts the taupe band only where windows sit inside it, and the violet clear of the glass', () => {
    const road = paneBoxes.filter((p) => p.out!.z !== 0 && Math.abs(p.box.cz) > PLATE_L / 2 - 0.5)
    expect(road.length).toBeGreaterThan(0)
    for (const p of road) {
      expect(p.bottom).toBeGreaterThanOrEqual(ZONES.bandLow - 1e-6)
      const x = Math.abs(p.box.cx)
      const half = p.box.w / 2
      expect(x + half <= ZONES.pierFrom + 1e-6 || x - half >= ZONES.pierTo - 1e-6).toBe(true)
    }
    expect(ZONES.endWall).toBeCloseTo(PLATE_W / 2)
    expect(ZONES.bandFrom).toBeGreaterThan(ZONES.pierTo)
  })

  it('dresses windows differently, always the same way, and shows coolers only on sold flats', () => {
    expect(new Set(paneBoxes.map((p) => p.curtain)).size).toBe(4)
    const coolers = trimBoxes(true).filter((b) => b.finish === FINISH.cooler)
    expect(coolers.length).toBeGreaterThan(2)
    expect(coolers.length).toBeLessThan(20)
    for (const c of coolers) expect(units.find((u) => u.id === c.unitId)!.status).toBe('sold')
    expect(trimBoxes(false).some((b) => b.finish === FINISH.cooler)).toBe(false)
  })
})
