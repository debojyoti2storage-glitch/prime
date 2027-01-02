// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { Rect, Vec2 } from './geometry'

export interface Point {
  x: number
  y: number
}
export type TagPlace = Point
export interface Size {
  w: number
  h: number
}
export interface View {
  left: number
  top: number
  right: number
  bottom: number
}
export interface TagSide {
  wall: [Point, Point]
  rooms: { id: string; at: Point }[]
}

export function tagSides<R extends Vec2>(rooms: readonly R[], flat: Rect): { wall: [Vec2, Vec2]; rooms: R[] }[] {
  const alongX = flat.maxX - flat.minX >= flat.maxZ - flat.minZ
  const middle = alongX ? (flat.minZ + flat.maxZ) / 2 : (flat.minX + flat.maxX) / 2
  const across = (r: Vec2) => (alongX ? r.z : r.x)
  return [
    {
      wall: alongX ? [{ x: flat.minX, z: flat.minZ }, { x: flat.maxX, z: flat.minZ }] : [{ x: flat.minX, z: flat.minZ }, { x: flat.minX, z: flat.maxZ }],
      rooms: rooms.filter((r) => across(r) < middle),
    },
    {
      wall: alongX ? [{ x: flat.minX, z: flat.maxZ }, { x: flat.maxX, z: flat.maxZ }] : [{ x: flat.maxX, z: flat.minZ }, { x: flat.maxX, z: flat.maxZ }],
      rooms: rooms.filter((r) => across(r) >= middle),
    },
  ]
}

function spread(wanted: number[], step: number, low: number, high: number): number[] {
  const groups: { sum: number; count: number }[] = []
  wanted.forEach((w, i) => {
    groups.push({ sum: w - i * step, count: 1 })
    while (groups.length > 1 && groups.at(-2)!.sum / groups.at(-2)!.count > groups.at(-1)!.sum / groups.at(-1)!.count) {
      const last = groups.pop()!
      groups.at(-1)!.sum += last.sum
      groups.at(-1)!.count += last.count
    }
  })
  const top = high - (wanted.length - 1) * step
  const fit = (v: number) => (top < low ? (top + low) / 2 : Math.min(top, Math.max(low, v)))
  return groups.flatMap((g) => Array<number>(g.count).fill(fit(g.sum / g.count))).map((v, i) => v + i * step)
}

const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), Math.max(low, high))

export function placeTags({ outline, sides, tag, gap, view }: { outline: Point[]; sides: TagSide[]; tag: Size; gap: number; view: View }): Map<string, TagPlace> {
  const places = new Map<string, TagPlace>()
  const middle = { x: outline.reduce((s, p) => s + p.x, 0) / outline.length, y: outline.reduce((s, p) => s + p.y, 0) / outline.length }
  const [left, right, top, bottom] = [view.left + tag.w / 2, view.right - tag.w / 2, view.top + tag.h / 2, view.bottom - tag.h / 2]
  for (const { wall, rooms } of sides) {
    const [a, b] = wall
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const t = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    const outward = (a.x - middle.x) * -t.y + (a.y - middle.y) * t.x >= 0 ? 1 : -1
    const n = { x: -t.y * outward, y: t.x * outward }
    const out = Math.max(...outline.map((p) => p.x * n.x + p.y * n.y)) + gap + (Math.abs(n.x) * tag.w + Math.abs(n.y) * tag.h) / 2
    const step = Math.min((tag.w + 4) / Math.abs(t.x), (tag.h + 4) / Math.abs(t.y))
    const ends = Math.abs(t.x) > Math.abs(t.y) ? [(left - n.x * out) / t.x, (right - n.x * out) / t.x] : [(top - n.y * out) / t.y, (bottom - n.y * out) / t.y]
    const sorted = rooms.map((r) => ({ id: r.id, along: r.at.x * t.x + r.at.y * t.y })).sort((p, q) => p.along - q.along)
    spread(sorted.map((r) => r.along), step, Math.min(...ends), Math.max(...ends)).forEach((along, i) =>
      places.set(sorted[i]!.id, { x: clamp(n.x * out + t.x * along, left, right), y: clamp(n.y * out + t.y * along, top, bottom) }),
    )
  }
  return places
}

export function fitScale({ flat, turn, tag, gap, room }: { flat: Size; turn: number; tag: Size; gap: number; room: Size }): number {
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))]
  const [beside, above] = flat.w >= flat.h ? [sin, cos] : [cos, sin]
  const wide = (room.w - 2 * beside * (tag.w + gap)) / (flat.w * cos + flat.h * sin)
  const high = (room.h - 2 * above * (tag.h + gap)) / (flat.w * sin + flat.h * cos)
  return Math.max(1, Math.min(wide, high))
}

export function lineStart(tag: TagPlace, size: Size, room: Point): Point {
  const dx = room.x - tag.x
  const dy = room.y - tag.y
  const part = Math.min(1, size.w / 2 / Math.abs(dx || 1e-9), size.h / 2 / Math.abs(dy || 1e-9))
  return { x: tag.x + dx * part, y: tag.y + dy * part }
}
