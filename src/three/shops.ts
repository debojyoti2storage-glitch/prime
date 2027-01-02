// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import type { Block } from './site'
import { Face, type Coat, type P3, type Paint } from './streetKit'

type Row = NonNullable<Block['shops']>
type Trade = 'sweets' | 'grocery' | 'medicine' | 'cafe' | 'flowers' | 'sarees' | 'fruit' | 'mobile' | 'salon' | 'books'
const [SERIF, SANS] = ['600 74px Georgia, "Times New Roman", serif', '700 66px "Segoe UI", system-ui, sans-serif']
export const SHOPS: { trade: Trade; name: string; board: string; ink: string; font: string; wall: string }[] = [
  { trade: 'sweets', name: 'Sweets', board: '#5e1a26', ink: '#ffe6bd', font: SERIF, wall: '#e9dcc8' },
  { trade: 'grocery', name: 'Supermarket', board: '#1c5f38', ink: '#ffffff', font: SANS, wall: '#eef0ea' },
  { trade: 'medicine', name: 'Pharmacy', board: '#eef1ee', ink: '#0b7a45', font: SANS, wall: '#f2f5f3' },
  { trade: 'cafe', name: 'Café', board: '#2b221c', ink: '#f6d9a8', font: SERIF, wall: '#8a6547' },
  { trade: 'flowers', name: 'Florist', board: '#dfe5d8', ink: '#2f5140', font: SERIF, wall: '#e6e9df' },
  { trade: 'sarees', name: 'Boutique', board: '#1a191d', ink: '#ecc97f', font: SERIF, wall: '#ded0bd' },
  { trade: 'fruit', name: 'Fresh Fruit', board: '#56703f', ink: '#ffffff', font: SANS, wall: '#e9e6d6' },
  { trade: 'mobile', name: 'Mobiles', board: '#12161b', ink: '#ffffff', font: SANS, wall: '#eceff2' },
  { trade: 'salon', name: 'Salon', board: '#ece5dd', ink: '#2a2628', font: SERIF, wall: '#e3dad0' },
  { trade: 'books', name: 'Books', board: '#1a3a57', ink: '#ffffff', font: SERIF, wall: '#c9b08c' },
]

const [FRAME, STONE, OAK, STEEL, WHITE] = ['#25282b', '#c3c0b9', '#a87b52', '#b4b9bd', '#f1f1ee']
const glow = (colour: string, much = 0.45): Coat => ({ lamp: `#${new THREE.Color(colour).multiplyScalar(much).getHexString()}` })
const DEEP = 2.3
const SILL = 0.16
const HEAD = 2.74
const BOARD = { y: 2.9, h: 0.68, out: 0.5 }
const long = (w: number) => w + 0.5
const EDGE = 0.13

const PACKS = ['#d8412f', '#f0b429', '#2f7fc1', '#3f9a4c', '#e87722', '#f3efe2', '#8b3f8f']
const SILKS = ['#a51f3a', '#d98a1f', '#1f6f5c', '#5a2a80', '#d3477a', '#1f4f94', '#c7a02b']

export const planters = (row: Row) => row.map((s, i) => ({ x: s.x + (i % 2 ? 1 : -1) * (long(s.w) / 2 - 0.42), z: s.z + 0.78 }))

export function drawShops(p: Paint, row: Row, lite: boolean) {
  const pots = planters(row)
  row.forEach((s, i) => {
    const shop = SHOPS[i % SHOPS.length]!
    const end = long(s.w)
    const f = new Face(p, s.x - end / 2, s.z, { x: 1, z: 0 })
    const [a, b] = [EDGE, end - EDGE]
    f.front(a, b, SILL, HEAD, -DEEP, shop.wall, glow(shop.wall))
    f.cheek(a, SILL, HEAD, -DEEP, 0, true, shop.wall, { ...glow(shop.wall, 0.36), low: 0.85 })
    f.cheek(b, SILL, HEAD, -DEEP, 0, false, shop.wall, { ...glow(shop.wall, 0.36), low: 0.85 })
    f.level(a, b, SILL, -DEEP, 0, '#b9b2a6', false, glow('#b9b2a6', 0.3))
    if (!lite) f.level(a, b, HEAD, -DEEP, 0, WHITE, true, glow(WHITE, 0.4))
    f.block(0, end, 0, SILL, 0, 1.25, STONE, false)
    if (!lite) f.level(0, end, SILL + 0.004, 0, 1.24, STONE, false, { lamp: '#6e5a3c' })
    for (const [l, r] of [[0, a], [b, end]] as const) f.block(l, r, SILL, BOARD.y, 0, BOARD.out, FRAME, false)
    f.block(0, end, BOARD.y - 0.05, BOARD.y + BOARD.h + 0.05, 0, BOARD.out - 0.03, FRAME)
    f.front(0.04, end - 0.04, BOARD.y, BOARD.y + BOARD.h, BOARD.out - 0.015, shop.board, glow(shop.board, 0.3))
    f.block(0, end, HEAD, BOARD.y - 0.05, 0, 1.15, FRAME, false)
    f.level(0, end, HEAD, 0, 1.15, OAK, true, glow(OAK, 0.5))
    f.front(0, end, HEAD + 0.035, HEAD + 0.07, 1.16, WHITE, { lamp: '#fff0cf' })
    if (!lite) for (const k of [0.2, 0.5, 0.8]) f.level(end * k - 0.07, end * k + 0.07, HEAD - 0.01, 0.6, 0.74, WHITE, true, { lamp: '#fff4dc' })
    const door = i % 2 ? [a + 0.25, a + 1.2] : [b - 1.2, b - 0.25]
    for (const x of lite ? door : [a + 0.02, ...door, b - 0.02])
      if (lite) f.front(x - 0.02, x + 0.02, SILL, HEAD, 0.05, FRAME)
      else f.block(x - 0.02, x + 0.02, SILL, HEAD, 0, 0.06, FRAME, false)
    if (!lite) {
      f.block(a, b, 2.28, 2.32, 0, 0.06, FRAME, false)
      f.block(a, b, SILL, SILL + 0.07, 0, 0.06, FRAME, false)
      const x = i % 2 ? door[1]! - 0.12 : door[0]! + 0.12
      p.tube(f.at(x, 0.75, 0.12), f.at(x, 1.75, 0.12), 0.018, 0.018, 6, STEEL, true, { rough: 0.3 })
    }
    const pot = pots[i]!
    p.box(pot.x, SILL, pot.z, 0.5, 0.45, 0.42, FRAME)

    const bx = (x: number, y: number, out: number, w: number, h: number, d: number, colour: string, coat: Coat = glow(colour)) => {
      if (!lite) return p.box(s.x + x, y, s.z + out, w, h, d, colour, 0, coat)
      f.front(end / 2 + x - w / 2, end / 2 + x + w / 2, y, y + h, out + d / 2, colour, coat)
    }
    const round = (x: number, y0: number, y1: number, out: number, r0: number, r1: number, colour: string, coat: Coat = glow(colour)) =>
      p.tube([s.x + x, y0, s.z + out], [s.x + x, y1, s.z + out], r0, r1, lite ? 4 : 12, colour, !lite, coat)
    const half = s.w / 2 - 0.02
    const shelves = (levels: number[], colours: string[], wide: number, high: number, board = WHITE) =>
      levels.filter((_, k) => !lite || k % 2 === 0).forEach((y, k) => {
        bx(0, y, -DEEP + 0.18, half * 2, 0.035, 0.36, board)
        if (!lite) f.front(a, b, y - 0.02, y, -DEEP + 0.34, WHITE, { lamp: '#ffeccb' })
        const count = Math.floor((half * 2) / (wide * (lite ? 2.6 : 1.15)))
        for (let j = 0; j < count; j++) bx(-half + ((j + 0.5) * half * 2) / count, y + 0.035, -DEEP + 0.18, lite ? wide * 2 : wide, high * (0.86 + ((Math.floor(j / 3) + k) % 3) * 0.07), 0.24, colours[(Math.floor(j / 3) + k * 2) % colours.length]!)
      })
    const counter = (goods: string[], face: string) => {
      bx(0, SILL, -0.95, half * 1.5, 0.55, 0.55, face)
      const count = lite ? 3 : 10
      for (let j = 0; j < count; j++) bx(-half * 0.68 + (half * 1.36 * j) / (count - 1), SILL + 0.57, -0.92, lite ? 0.3 : 0.2, 0.12, 0.36, goods[j % goods.length]!)
      bx(0, SILL + 0.93, -0.95, half * 1.5, 0.03, 0.55, '#cfdcde', { rough: 0.15, lamp: '#7a6a4c' })
      if (!lite) for (const e of [-1, 1]) bx(e * half * 0.745, SILL + 0.55, -0.95, 0.02, 0.38, 0.55, STEEL)
    }
    const lamps = (colour: string, xs = [-0.8, 0, 0.8]) => {
      for (const x of xs) {
        if (!lite) p.tube([s.x + x, HEAD, s.z - 0.85], [s.x + x, 2.4, s.z - 0.85], 0.008, 0.008, 3, FRAME)
        round(x, 2.2, 2.4, -0.85, 0.15, 0.04, colour, { lamp: '#ffd9a0' })
      }
    }

    switch (shop.trade) {
      case 'sweets':
        shelves([1.2, 1.75], ['#c9973f', '#f4ead6', '#7a2a34'], 0.26, 0.2, OAK)
        counter(['#f6f0e2', '#7a3a1c', '#f0a63a', '#f3d9da', '#e2c27a'], '#f3ede2')
        lamps('#c79a4a')
        break
      case 'grocery':
        shelves([0.5, 0.95, 1.4, 1.85], PACKS, 0.17, 0.32)
        for (const y of [0.2, 0.55, 0.9]) {
          bx(0, SILL + y - 0.04, -0.95, half * 1.3, 0.03, 0.5, STEEL)
          const count = lite ? 3 : 11
          for (let j = 0; j < count; j++) bx(-half * 0.6 + (half * 1.2 * j) / (count - 1), SILL + y - 0.01, -0.95, lite ? 0.3 : 0.17, 0.25, 0.42, PACKS[(Math.floor(j / 2) + Math.round(y * 9)) % PACKS.length]!)
        }
        break
      case 'medicine':
        shelves([0.55, 0.95, 1.35, 1.75, 2.12], ['#ffffff', '#8cc4dd', '#ffffff', '#86c79b', '#e6ddd6'], 0.15, 0.24)
        counter(['#ffffff', '#8cc4dd', '#86c79b'], '#e9efeb')
        for (const [w, h] of [[0.46, 0.15], [0.15, 0.46]] as const) bx(-half + 0.45, 2.02 - h / 2, 0.1, w, h, 0.05, '#12a457', { lamp: '#2fe07c' })
        break
      case 'cafe': {
        shelves([1.45, 1.95], ['#efe6d6', '#3a2a20', '#c98f3c'], 0.18, 0.2, '#4a3426')
        bx(0.25, SILL, -1.35, half * 1.4, 1, 0.5, OAK)
        bx(0.25, SILL + 1, -1.33, half * 1.45, 0.05, 0.6, WHITE)
        bx(0.75, SILL + 1.05, -1.4, 0.6, 0.4, 0.4, STEEL, { rough: 0.25, lamp: '#5a4a35' })
        lamps('#1f1c1a')
        for (const x of [-0.85, 0.35]) {
          round(x, SILL, SILL + 0.7, -0.5, 0.03, 0.03, FRAME)
          round(x, SILL + 0.7, SILL + 0.74, -0.5, 0.27, 0.27, WHITE)
          for (const e of [-0.42, 0.42]) {
            bx(x + e, SILL + 0.42, -0.5, 0.32, 0.04, 0.34, OAK)
            if (!lite) for (const l of [-0.13, 0.13]) bx(x + e + l, SILL, -0.5, 0.025, 0.42, 0.28, FRAME)
          }
        }
        break
      }
      case 'flowers':
        shelves([1.3, 1.85], ['#e6e2d8', '#7f9a78', '#c9bfae'], 0.22, 0.24, OAK)
        for (let k = 0; k < 3; k++) {
          const [y, out] = [SILL + 0.65 - k * 0.3, -1.35 + k * 0.42]
          bx(0, SILL, out, half * 1.75, y - SILL, 0.42, WHITE)
          for (let j = 0; j < 6; j++) {
            const x = -half * 0.75 + (half * 1.5 * j) / 5
            const bunch = ['#d9477a', '#f4efe6', '#f0b429', '#c22f3a', '#b56fc0', '#f08a1c'][(j + k * 2) % 6]!
            round(x, y, y + 0.2, out, 0.06, 0.08, '#8fa5a0')
            round(x, y + 0.2, y + 0.32, out, 0.09, 0.17, '#4f7a42')
            round(x, y + 0.32, y + 0.44, out, 0.18, 0.09, bunch)
          }
        }
        break
      case 'sarees':
        shelves([0.5, 0.95, 1.4, 1.85], SILKS, 0.34, 0.3, '#5b4636')
        if (!lite) p.tube([s.x - 0.75, 1.85, s.z - 1.2], [s.x + 0.75, 1.85, s.z - 1.2], 0.015, 0.015, 5, '#c9a55a')
        for (let j = 0; j < (lite ? 3 : 9); j++) bx(-0.65 + (1.3 * j) / (lite ? 2 : 8), 0.75, -1.2, lite ? 0.24 : 0.1, 1.08, 0.36, SILKS[j % SILKS.length]!)
        for (const [x, c] of [[-half + 0.38, '#a51f3a'], [half - 0.38, '#1f6f5c']] as const) {
          bx(x, SILL, -0.45, 0.55, 0.12, 0.5, WHITE)
          round(x, SILL + 0.12, 1.15, -0.45, 0.23, 0.12, c)
          round(x, 1.15, 1.55, -0.45, 0.12, 0.16, c)
          round(x, 1.6, 1.82, -0.45, 0.07, 0.085, '#e8e2d8')
          bx(x + 0.05, 0.6, -0.27, 0.09, 0.95, 0.03, '#e3b341')
        }
        break
      case 'fruit': {
        shelves([1.35, 1.85], ['#e8a13c', '#c9d9a0', '#c22f3a'], 0.2, 0.24, OAK)
        const goods = ['#e2711d', '#c22f3a', '#6fae3c', '#f0c02c', '#6b2f63', '#d8422f', '#e8d9a8', '#7fae3e', '#f08a1c', '#b83a2c', '#94b84a', '#f3d36a']
        for (let j = 0; j < 12; j++) {
          const k = Math.floor(j / 4)
          const [x, y, out] = [-half * 0.72 + (j % 4) * half * 0.48, SILL + 0.82 - k * 0.27, -1.4 + k * 0.42]
          bx(x, SILL, out, half * 0.46, y - SILL, 0.4, OAK)
          if (lite) bx(x, y, out, half * 0.4, 0.1, 0.3, goods[j]!)
          else for (let m = 0; m < 6; m++) p.tube([s.x + x + ((m % 3) - 1) * 0.19, y - 0.02, s.z + out + (m < 3 ? -0.09 : 0.09)], [s.x + x + ((m % 3) - 1) * 0.19, y + 0.11, s.z + out + (m < 3 ? -0.09 : 0.09)], 0.1, 0.055, 7, goods[j]!, true, glow(goods[j]!))
        }
        break
      }
      case 'mobile':
        for (const [x, c] of [[-0.95, '#2f7fd8'], [0, '#e2543f'], [0.95, '#6a4fc4']] as const) bx(x, 1.2, -DEEP + 0.05, 0.8, 1, 0.05, c, glow(c, 0.9))
        for (const x of [-0.72, 0.72]) {
          bx(x, SILL + 0.78, -1.1, 0.95, 0.06, 1.1, OAK)
          for (const l of [-0.4, 0.4]) bx(x + l, SILL, -1.1, 0.06, 0.78, 1, WHITE)
          for (let j = 0; j < (lite ? 1 : 6); j++) bx(x - 0.28 + (j % 3) * 0.28, SILL + 0.84, -0.8 - Math.floor(j / 3) * 0.5, 0.1, 0.13, 0.03, '#15181c', { lamp: '#5b86c4', rough: 0.2 })
        }
        break
      case 'salon':
        for (const x of [-0.8, 0.8]) {
          p.tube([s.x + x, 1.6, s.z - DEEP + 0.02], [s.x + x, 1.6, s.z - DEEP + 0.05], 0.48, 0.48, lite ? 8 : 24, WHITE, true, { lamp: '#ffe9c6' })
          p.tube([s.x + x, 1.6, s.z - DEEP + 0.05], [s.x + x, 1.6, s.z - DEEP + 0.07], 0.42, 0.42, lite ? 8 : 24, '#b9cbd1', true, { rough: 0.2, lamp: '#6e675a' })
          bx(x, 0.92, -DEEP + 0.2, 1, 0.05, 0.36, OAK)
          round(x, SILL, SILL + 0.05, -1.15, 0.26, 0.26, STEEL)
          round(x, SILL + 0.05, SILL + 0.4, -1.15, 0.04, 0.04, STEEL)
          bx(x, SILL + 0.4, -1.15, 0.54, 0.13, 0.52, '#3a3330')
          bx(x, SILL + 0.5, -0.93, 0.52, 0.6, 0.09, '#3a3330')
        }
        lamps('#c79a4a', [0])
        break
      case 'books':
        shelves([0.45, 0.85, 1.25, 1.65, 2.05], ['#8f2f2a', '#1f4f94', '#e2c98a', '#2f7a4a', '#d98a1f', '#efe9dc'], 0.07, 0.29, OAK)
        bx(0, SILL + 0.6, -0.95, half * 1.4, 0.05, 0.7, OAK)
        for (const x of [-0.9, 0.9]) bx(x, SILL, -0.95, 0.05, 0.6, 0.6, OAK)
        for (let j = 0; j < 5; j++) for (let k = 0; k < (lite ? 1 : 3); k++) bx(-0.8 + j * 0.4, SILL + 0.65 + k * 0.05, -0.95, 0.24, lite ? 0.14 : 0.045, 0.34, SILKS[(j * 2 + k) % SILKS.length]!)
        lamps('#25282b')
        break
    }
  })
}

const flat = (row: Row, corners: (s: Row[number]) => P3[], uvs?: (i: number) => number[]) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(row.flatMap((s) => corners(s).flat()), 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(row.flatMap(() => [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3))
  if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(row.flatMap((_, i) => uvs(i)), 2))
  g.setIndex(row.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)))
  return g
}
const upright = (x: number, half: number, y0: number, y1: number, z: number): P3[] => [[x - half, y0, z], [x + half, y0, z], [x + half, y1, z], [x - half, y1, z]]

export const boardGeometry = (row: Row) =>
  flat(row, (s) => upright(s.x, long(s.w) / 2 - 0.04, BOARD.y, BOARD.y + BOARD.h, s.z + BOARD.out), (i) => {
    const [low, high] = [1 - (i + 1) / row.length, 1 - i / row.length]
    return [0, low, 1, low, 1, high, 0, high]
  })

export const glassGeometry = (row: Row) => flat(row, (s) => upright(s.x, long(s.w) / 2 - EDGE, SILL, HEAD, s.z + 0.03))

export function boardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  const [w, h] = [768, 152]
  ;[c.width, c.height] = [w, h * SHOPS.length]
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  SHOPS.forEach((s, i) => {
    const y = i * h
    g.shadowBlur = 0
    g.fillStyle = s.board
    g.fillRect(0, y, w, h)
    g.font = s.font
    g.letterSpacing = '5px'
    g.save()
    g.beginPath()
    g.rect(0, y, w, h)
    g.clip()
    g.shadowColor = s.ink
    g.shadowBlur = 20
    g.fillStyle = s.ink
    g.fillText(s.name, w / 2, y + h / 2 + 3, w * 0.86)
    g.restore()
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
