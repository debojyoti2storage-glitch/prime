// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { photo, type Photo } from '../lib/photos'
import { make, seeded, speckle, surface, type Draw } from './textures'

const blotches = (g: CanvasRenderingContext2D, w: number, h: number, rand: () => number, count: number, size: number, colours: string[]) => {
  for (let i = 0; i < count; i++) {
    const [x, y, r] = [rand() * w, rand() * h, size * (0.4 + rand())]
    for (const dx of [0, w, -w])
      for (const dy of [0, h, -h]) {
        if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue
        const fade = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        fade.addColorStop(0, colours[i % colours.length]!)
        fade.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = fade
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
      }
  }
}

const grass: Draw = (g, w, h, rand) => {
  g.fillStyle = '#8b9466'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, rand, 18, w * 0.13, ['rgba(166,158,104,0.2)', 'rgba(112,134,72,0.2)'])
  const tones = ['rgba(86,108,52,0.55)', 'rgba(168,180,112,0.5)', 'rgba(120,140,74,0.55)', 'rgba(190,182,130,0.45)', 'rgba(104,126,62,0.55)']
  g.lineWidth = w / 420
  for (let i = 0; i < 9000; i++) {
    const [x, y, l] = [rand() * w, rand() * h, (w / 90) * (0.4 + rand())]
    g.strokeStyle = tones[i % tones.length]!
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + (rand() - 0.5) * l * 1.6, y - l * (rand() - 0.3))
    g.stroke()
  }
}

const earth: Draw = (g, w, h, rand) => {
  g.fillStyle = '#a3916f'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, rand, 40, w * 0.12, ['rgba(130,112,80,0.45)', 'rgba(182,166,134,0.45)', 'rgba(112,118,70,0.4)'])
  speckle(g, w, h, rand, 9000, w / 200, 0.2)
  for (let i = 0; i < 1200; i++) {
    g.fillStyle = i % 2 ? 'rgba(104,116,62,0.45)' : 'rgba(205,194,168,0.5)'
    g.fillRect(rand() * w, rand() * h, w / 260, w / 260)
  }
}

const paver: Draw = (g, w, h, rand) => {
  g.fillStyle = '#6f6654'
  g.fillRect(0, 0, w, h)
  const [cols, rows] = [12, 24]
  const [cw, rh] = [w / cols, h / rows]
  const gap = Math.max(0.7, w / 620)
  const zig = rh * 0.24
  for (let j = 0; j < rows; j++)
    for (let i = -1; i <= cols; i++) {
      const [x, y] = [(i + (j % 2) / 2) * cw, j * rh]
      const v = rand()
      const tone = i === -1 || i === cols ? 168 : 156 + v * 26
      g.fillStyle = `rgb(${tone | 0},${(tone * 0.945) | 0},${(tone * 0.82) | 0})`
      g.beginPath()
      const wave = [0, 1, 0, -1, 0]
      for (let k = 0; k <= 4; k++) g.lineTo(x + gap + ((cw - gap * 2) * k) / 4, y + gap + wave[k]! * zig)
      for (let k = 4; k >= 0; k--) g.lineTo(x + gap + ((cw - gap * 2) * k) / 4, y + rh - gap + wave[k]! * zig)
      g.fill()
    }
  blotches(g, w, h, rand, 14, w * 0.2, ['rgba(92,80,58,0.16)', 'rgba(232,222,196,0.14)'])
  speckle(g, w, h, rand, 5000, w / 380, 0.12)
}

const asphalt: Draw = (g, w, h, rand) => {
  g.fillStyle = '#8f8e8c'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, rand, 22, w * 0.16, ['rgba(88,89,90,0.22)', 'rgba(168,162,150,0.24)'])
  speckle(g, w, h, rand, 24000, w / 420, 0.18)
}

const road: Draw = (g, w, h, rand) => {
  g.fillStyle = '#8f8e8c'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, rand, 40, h * 0.3, ['rgba(88,89,90,0.2)', 'rgba(168,162,150,0.22)'])
  speckle(g, w, h, rand, 60000, w / 1400, 0.16)
  const m = h / 10
  const band = (y: number, half: number, colour: string) => {
    const fade = g.createLinearGradient(0, (y - half) * m, 0, (y + half) * m)
    fade.addColorStop(0, 'rgba(0,0,0,0)')
    fade.addColorStop(0.5, colour)
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = fade
    g.fillRect(0, (y - half) * m, w, half * 2 * m)
  }
  for (const lane of [2.65, 7.35]) {
    for (const side of [-0.85, 0.85]) band(lane + side, 0.5, 'rgba(38,39,41,0.2)')
    band(lane, 0.4, 'rgba(150,146,136,0.16)')
  }
  for (const [y, half] of [[0, 0.6], [10, 0.6]] as const) band(y, half, 'rgba(166,150,120,0.3)')
  g.lineWidth = Math.max(1, m * 0.022)
  g.strokeStyle = 'rgba(28,28,29,0.5)'
  for (let i = 0; i < 16; i++) {
    let [x, y] = [rand() * w, rand() * h]
    g.beginPath()
    g.moveTo(x, y)
    for (let k = 0; k < 9; k++) g.lineTo((x += (rand() - 0.3) * m * 0.7), (y += (rand() - 0.5) * m * 0.5))
    g.stroke()
  }
  for (const [edge, dir] of [[0, 1], [h, -1]] as const) {
    g.fillStyle = 'rgba(158,143,112,0.85)'
    g.beginPath()
    g.moveTo(0, edge)
    for (let x = 0; x <= w; x += m * 0.3) g.lineTo(x, edge + dir * m * (0.05 + (x === 0 || x + m * 0.3 > w ? 0.1 : rand() * rand() * 0.5)))
    g.lineTo(w, edge)
    g.fill()
  }
  speckle(g, w, h, rand, 9000, w / 1400, 0.2)
}

const track: Draw = (g, w, h, rand) => {
  g.fillStyle = '#8c7f73'
  g.fillRect(0, 0, w, h)
  speckle(g, w, h, rand, 16000, w / 110, 0.34)
  const m = h / 19
  for (let k = 0; k < 4; k++) {
    const y = (9.5 + (k - 1.5) * 4.4 - 1.35) * m
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 3 ? '#a39e95' : '#948e85'
      g.fillRect(((i + 0.3) * w) / 16, y, (w / 16) * 0.42, 2.7 * m)
    }
    g.fillStyle = 'rgba(84,60,46,0.4)'
    for (const s of [-0.84, 0.84]) g.fillRect(0, y + (1.35 + s - 0.2) * m, w, 0.4 * m)
  }
}

export function noiseTexture(): THREE.DataTexture {
  const n = 128
  const rand = seeded(3)
  const out = new Float32Array(n * n)
  for (const [cells, weight] of [[4, 0.42], [8, 0.28], [16, 0.18], [32, 0.12]] as const) {
    const grid = Array.from({ length: cells * cells }, rand)
    const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)]!
    const ease = (t: number) => t * t * (3 - 2 * t)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [u, v] = [(x * cells) / n, (y * cells) / n]
        const [i, j] = [Math.floor(u), Math.floor(v)]
        const [a, b] = [ease(u - i), ease(v - j)]
        out[y * n + x]! += weight * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b)
      }
  }
  const data = new Uint8Array(n * n * 4)
  out.forEach((v, i) => {
    const byte = Math.max(0, Math.min(255, ((v - 0.5) * 1.9 + 0.5) * 255))
    data.set([byte, byte, byte, 255], i * 4)
  })
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

export type GroundKind = 'grass' | 'earth' | 'paver' | 'drive' | 'asphalt' | 'road' | 'track'

function real(name: Photo, size: number, drawn: () => THREE.Texture): THREE.Texture {
  const image = photo(name)
  return image ? surface(image, [size, size]) : drawn()
}
const blocks = (lite: boolean) => real('paver', 2, () => make(lite ? 512 : 1024, lite ? 512 : 1024, [2.76, 2.76], paver, 'street', 'paver'))

export const groundTexture: Record<GroundKind, (lite: boolean) => THREE.Texture> = {
  grass: (lite) => real('lawn', 3.2, () => make(lite ? 256 : 512, lite ? 256 : 512, [7, 7], grass, 'street', 'grass')),
  earth: (lite) => make(lite ? 256 : 512, lite ? 256 : 512, [9, 9], earth, 'street', 'earth'),
  paver: blocks,
  drive: blocks,
  asphalt: (lite) => real('asphalt', 3, () => make(lite ? 256 : 512, lite ? 256 : 512, [6, 6], asphalt, 'street', 'asphalt')),
  road: (lite) => {
    const t = real('road', 1, () => make(lite ? 1024 : 2048, lite ? 256 : 512, [40, 10], road, 'street', 'road'))
    t.repeat.set(1 / 40, 1 / 10)
    t.offset.y = 0.5
    return t
  },
  track: (lite) => {
    const t = real('track', 1, () => make(lite ? 256 : 512, lite ? 512 : 1024, [9.6, 19], track, 'street', 'track'))
    t.repeat.set(1 / 9.6, 1 / 19)
    t.offset.y = 0.5
    return t
  },
}

export interface GroundLook {
  dark: string
  light: string
  patch: number
  loose: boolean
  tufts?: number
  damp?: number
}

export const GROUND_LOOKS: Record<GroundKind | 'land', GroundLook> = {
  land: { dark: '#8fa08a', light: '#f0d9b8', patch: 0.0045, loose: true, tufts: 0.3 },
  grass: { dark: '#9fb89c', light: '#cadcc0', patch: 0.013, loose: true, tufts: 0.22 },
  earth: { dark: '#b3aa92', light: '#ece2cc', patch: 0.016, loose: true, tufts: 0.6 },
  paver: { dark: '#c4bcae', light: '#f4efe4', patch: 0.021, loose: false },
  drive: { dark: '#85878c', light: '#aeaeb0', patch: 0.021, loose: false },
  asphalt: { dark: '#8e8f92', light: '#b9b6b0', patch: 0.024, loose: true, damp: 0.2 },
  road: { dark: '#9a9a9b', light: '#c4c0b9', patch: 0.011, loose: false, damp: 0.3 },
  track: { dark: '#c9c2ba', light: '#f0e8de', patch: 0.012, loose: false },
}

export function groundMaterial(map: THREE.Texture, noise: THREE.Texture, look: GroundLook, lite: boolean) {
  const m = lite ? new THREE.MeshLambertMaterial({ map }) : new THREE.MeshStandardMaterial({ map, roughness: 1 })
  const mix = look.loose && !lite
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uNoise: { value: noise }, uDark: { value: new THREE.Color(look.dark) }, uLight: { value: new THREE.Color(look.light) }, uPatch: { value: look.patch }, uDamp: { value: look.damp ?? 0 }, uTufts: { value: look.tufts ?? 0.12 },
    })
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec2 vGround;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec2 vGround;\nuniform sampler2D uNoise;\nuniform vec3 uDark, uLight;\nuniform float uPatch, uDamp, uTufts;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
         `
        vec3 pattern = texture2D(map, vMapUv).rgb;
        ${mix ? 'vec3 other = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.37 + 0.31).rgb;\npattern = mix(pattern, other, smoothstep(0.3, 0.7, texture2D(uNoise, vGround * 0.027).r));' : ''}
        float wide = texture2D(uNoise, vGround * uPatch).r;
        float fine = texture2D(uNoise, vGround.yx * uPatch * 4.7 + 0.4).r;
        diffuseColor.rgb *= pattern * mix(uDark, uLight, clamp(wide * 0.65 + fine * 0.35, 0.0, 1.0));
        float tuft = texture2D(uNoise, vGround * 0.083).r * 0.4 + texture2D(uNoise, vGround.yx * 0.27 + 0.3).r * 0.6;
        diffuseColor.rgb *= 1.0 + uTufts * (tuft - 0.5) * 1.15;
        diffuseColor.rgb *= 0.84 + 0.32 * texture2D(uNoise, vGround * 1.37).r;
        float damp = uDamp * smoothstep(0.56, 0.86, texture2D(uNoise, vGround * vec2(0.031, 0.083) + 0.17).r + pattern.r * 0.12);
        diffuseColor.rgb *= 1.0 - 0.42 * damp;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.82 + 0.18 * pattern.g, 0.3, damp);')
  }
  m.customProgramCacheKey = () => `ground-${mix ? 'loose' : 'laid'}`
  return m
}

export function waterMaterial(noise: THREE.Texture, lite: boolean) {
  const m = lite ? new THREE.MeshLambertMaterial({ color: '#38483c' }) : new THREE.MeshStandardMaterial({ color: '#38483c', roughness: 0.12, envMapIntensity: 2.6 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noise }
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec2 vGround;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec2 vGround;\nuniform sampler2D uNoise;\nvoid main() {')
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 ripple = vec2(texture2D(uNoise, vGround * vec2(0.09, 0.21)).r, texture2D(uNoise, vGround.yx * vec2(0.17, 0.08) + 0.5).r) - 0.5;
        normal = normalize(normal + (viewMatrix * vec4(ripple.x, 0.0, ripple.y, 0.0)).xyz * 0.09);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float flatView = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 3.0);
        #ifdef USE_FOG
          outgoingLight = mix(outgoingLight, fogColor * 0.85, flatView * 0.7);
        #endif
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => 'water'
  return m
}
