/**
 * Light inside a flat, added to ordinary materials instead of real lights:
 * daylight from the map in lib/daylightMap.ts, a lamp per room in the evening, small warm lamps on tables, and windows mirrored in polished floors.
 * Where a surface is on the plan decides its light, so nothing leaks through walls.
 */
import * as THREE from 'three'
import type { UnitType } from '../data/schema'
import { bakeDaylight } from '../lib/daylightMap'
import { roomRect } from '../lib/geometry'
import { accentLamps, lampsByRoom, roomLamps, type Lamp } from '../lib/interior'
import type { Dial } from './lamps'

export interface RoomDials {
  /** Share of the ordinary light that reaches the room. */
  outside: Dial
  lamps: Dial
  /** Small lamps that belong to the furniture: lit by day too, gone when the flat is empty. */
  accents: Dial
  /** How strongly the daylight map shapes the light: less when the flat is seen with its ceiling off. */
  shaping: Dial
}

/** The daylight map as a picture: direction of the light in red and green, amount in blue, nearness of walls in alpha. */
export function daylightTexture(type: UnitType): THREE.DataTexture {
  const { cols, rows, amount, from, nook } = bakeDaylight(type)
  const data = new Uint8Array(cols * rows * 4)
  for (let i = 0; i < cols * rows; i++) {
    data[i * 4] = (from[i * 2]! * 0.5 + 0.5) * 255
    data[i * 4 + 1] = (from[i * 2 + 1]! * 0.5 + 0.5) * 255
    data[i * 4 + 2] = amount[i]! * 255
    data[i * 4 + 3] = nook[i]! * 255
  }
  const t = new THREE.DataTexture(data, cols, rows)
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** Windows and the open balcony side, each with the room it can be seen from. */
function panesOf(type: UnitType) {
  const panes = [
    ...type.windows.map((w) => ({ ...w, y0: 2.25 - w.height, y1: 2.25, bars: 1 })),
    ...type.balconies.map((b) => ({ ...b, y0: 1.05, y1: 2.5, bars: 0, room: 'verandah' })),
  ]
  return panes.map((p) => {
    const room = roomRect(type.rooms.find((r) => r.id === p.room)!)
    if (!p.bars) {
      // Through a wide sliding door the living room sees the sky as well.
      const next = type.doors.find((d) => d.type === 'D4')
      const living = next && type.rooms.find((r) => r.kind === 'living')
      if (living) {
        const l = roomRect(living)
        room.minX = Math.min(room.minX, l.minX)
        room.minZ = Math.min(room.minZ, l.minZ)
        room.maxX = Math.max(room.maxX, l.maxX)
        room.maxZ = Math.max(room.maxZ, l.maxZ)
      }
    }
    const runX = p.w > p.d
    return {
      at: new THREE.Vector4(p.x + p.w / 2, p.z + p.d / 2, (runX ? p.w : p.d) / 2, runX ? 1 : 0),
      height: new THREE.Vector3(p.y0, p.y1, p.bars),
      room: new THREE.Vector4(room.minX, room.minZ, room.maxX, room.maxZ),
    }
  })
}

export interface RoomLight {
  apply(material: THREE.Material, polished?: number): void
  dispose(): void
}

/** `polished` in `apply` is how clearly a surface mirrors the windows and lamps, 0 to 1. */
export function roomLight(type: UnitType, dials: RoomDials, more: Lamp[] = []): RoomLight {
  const map = daylightTexture(type)
  const { minX, minZ, cell, cols, rows } = bakeDaylight(type)
  const lamps = roomLamps(type)
  const { lamps: accents, ranges } = lampsByRoom(lamps, [...accentLamps(type), ...more])
  // Reaching a little into the walls, so that corners and joints are not left dark.
  const e = 0.06
  const panes = panesOf(type)
  const shared = {
    uRooms: { value: lamps.map((l) => new THREE.Vector4(l.rect.minX - e, l.rect.minZ - e, l.rect.maxX + e, l.rect.maxZ + e)) },
    uSpots: { value: lamps.map((l) => new THREE.Vector4(l.x, l.y, l.z, l.power)) },
    uAccentRange: { value: ranges.map(([from, to]) => new THREE.Vector2(from, to)) },
    uAccentSpots: { value: accents.map((l) => new THREE.Vector4(l.x, l.y, l.z, l.power)) },
    uAccents: dials.accents,
    uOutside: dials.outside,
    uLamps: dials.lamps,
    uShaping: dials.shaping,
    uDay: { value: map },
    uDayBox: { value: new THREE.Vector4(minX, minZ, 1 / (cols * cell), 1 / (rows * cell)) },
    uPanes: { value: panes.map((p) => p.at) },
    uPaneHeight: { value: panes.map((p) => p.height) },
    uPaneRoom: { value: panes.map((p) => p.room) },
  }
  const n = lamps.length
  const a = accents.length
  const w = panes.length
  return {
    dispose: () => map.dispose(),
    apply(material, polished = 0) {
      const mirror = polished > 0
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, shared, { uPolished: { value: polished } })
        shader.vertexShader = shader.vertexShader
          .replace('void main() {', `varying vec3 vSpot;\nvarying vec3 vFace;\n${mirror ? 'varying vec3 vEye;\n' : ''}void main() {`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSpot = position;\nvFace = normal;\n${mirror ? 'vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;' : ''}`)
        shader.fragmentShader = shader.fragmentShader
          .replace(
            'void main() {',
            /* glsl */ `
            varying vec3 vSpot;
            varying vec3 vFace;
            uniform vec4 uRooms[${n}];
            uniform vec4 uSpots[${n}];
            uniform vec2 uAccentRange[${n}];
            uniform vec4 uAccentSpots[${a}];
            uniform float uAccents;
            uniform float uOutside;
            uniform float uLamps;
            uniform float uShaping;
            uniform sampler2D uDay;
            uniform vec4 uDayBox;
            // rgb: daylight that arrives here; a: how open the spot is.
            vec4 daylight() {
              vec3 n = normalize(vFace);
              vec4 m = texture2D(uDay, (vSpot.xz + n.xz * 0.09 - uDayBox.xy) * uDayBox.zw);
              vec2 from = m.rg * 2.0 - 1.0;
              float facing = 0.66 + 0.55 * dot(n.xz, from) + 0.16 * max(n.y, 0.0) - 0.08 * max(-n.y, 0.0);
              float upright = 1.0 - abs(n.y);
              float open = 1.0 - 0.6 * smoothstep(0.1, 0.75, m.a);
              open *= 1.0 - 0.42 * exp(-max(vSpot.y, 0.0) * 6.0) * upright;
              open *= 1.0 - 0.2 * exp(-max(2.8 - vSpot.y, 0.0) * 6.0) * upright;
              float light = m.b * facing;
              vec3 tone = mix(vec3(1.0, 0.93, 0.84), vec3(1.0, 0.995, 0.98), smoothstep(0.1, 0.7, light));
              return vec4(tone * (0.27 + 1.42 * light), open);
            }
            // Which room a spot is in, or -1. Found once, so that only that room's lamps are asked.
            int roomHere() {
              vec3 p = vSpot + normalize(vFace) * 0.05;
              for (int i = 0; i < ${n}; i++) {
                vec4 r = uRooms[i];
                if (p.x >= r.x && p.z >= r.y && p.x <= r.z && p.z <= r.w) return i;
              }
              return -1;
            }
            // Pools of warm light on whatever stands near a small lamp.
            vec3 accentLight(int room) {
              if (room < 0 || uAccents <= 0.0) return vec3(0.0);
              vec3 n = normalize(vFace);
              vec3 p = vSpot + n * 0.03;
              float sum = 0.0;
              int end = int(uAccentRange[room].y);
              for (int i = int(uAccentRange[room].x); i < end; i++) {
                vec3 to = uAccentSpots[i].xyz - p;
                float d2 = dot(to, to);
                sum += uAccentSpots[i].w * (0.22 + 0.78 * max(dot(n, to) / sqrt(d2), 0.0)) * 0.11 / (0.07 + d2);
              }
              return vec3(1.0, 0.64, 0.31) * sum * uAccents;
            }
            vec3 lampLight(int room) {
              if (uLamps <= 0.0) return vec3(0.0);
              vec3 n = normalize(vFace);
              vec3 p = vSpot + n * 0.05;
              float sum = 0.24;
              if (room >= 0) {
                vec3 to = uSpots[room].xyz - p;
                float d2 = dot(to, to);
                sum = uSpots[room].w * (0.17 + 1.9 * max(dot(n, to) / sqrt(d2), 0.0) / (1.0 + 0.5 * d2));
              }
              return vec3(1.0, 0.8, 0.56) * sum;
            }
            ${
              mirror
                ? /* glsl */ `
            varying vec3 vEye;
            uniform float uPolished;
            uniform vec4 uPanes[${w}];
            uniform vec3 uPaneHeight[${w}];
            uniform vec4 uPaneRoom[${w}];
            float band(float v, float low, float high, float soft) {
              return smoothstep(low - soft, low + soft, v) * (1.0 - smoothstep(high - soft, high + soft, v));
            }
            // Windows and lamps as a polished surface shows them, blurred with distance.
            vec3 mirrored() {
              vec3 n = normalize(vFace);
              vec3 v = normalize(vSpot - vEye);
              vec3 r = reflect(v, n);
              float fresnel = 0.05 + 0.95 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 4.0);
              vec3 sum = vec3(0.0);
              for (int i = 0; i < ${w}; i++) {
                vec4 room = uPaneRoom[i];
                vec2 q = vSpot.xz;
                if (q.x < room.x - 0.02 || q.y < room.y - 0.02 || q.x > room.z + 0.02 || q.y > room.w + 0.02) continue;
                vec4 pane = uPanes[i];
                bool runX = pane.w > 0.5;
                float ahead = runX ? r.z : r.x;
                float gap = runX ? pane.y - vSpot.z : pane.x - vSpot.x;
                float t = gap / (abs(ahead) < 0.0001 ? 0.0001 : ahead);
                if (t < 0.0) continue;
                vec3 hit = vSpot + r * t;
                float along = runX ? hit.x - pane.x : hit.z - pane.y;
                float soft = 0.015 + 0.035 * t;
                float seen = band(along, -pane.z, pane.z, soft) * band(hit.y, uPaneHeight[i].x, uPaneHeight[i].y, soft * 1.4);
                seen *= 1.0 - uPaneHeight[i].z * band(along, -0.03, 0.03, soft) * 0.7;
                sum += vec3(0.93, 0.97, 1.0) * seen * 1.25 * uOutside;
              }
              if (uLamps > 0.0 && r.y > 0.02) {
                vec3 hit = vSpot + r * ((2.72 - vSpot.y) / r.y);
                for (int i = 0; i < ${n}; i++) {
                  vec4 room = uRooms[i];
                  if (vSpot.x < room.x || vSpot.z < room.y || vSpot.x > room.z || vSpot.z > room.w) continue;
                  sum += vec3(1.0, 0.8, 0.52) * (1.0 - smoothstep(0.06, 0.34, distance(hit.xz, uSpots[i].xz))) * 1.6 * uLamps;
                }
              }
              return sum * fresnel * uPolished;
            }`
                : ''
            }
            void main() {`,
          )
          .replace(
            '#include <aomap_fragment>',
            /* glsl */ `#include <aomap_fragment>
            vec4 day = daylight();
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), day.rgb, uShaping) * day.a;
            reflectedLight.indirectSpecular *= mix(1.0, clamp(day.g, 0.25, 1.0), uShaping) * day.a;`,
          )
          .replace(
            '#include <opaque_fragment>',
            `int room = roomHere();\noutgoingLight = outgoingLight * uOutside + diffuseColor.rgb * (lampLight(room) * uLamps + accentLight(room)) * day.a;\n${mirror ? 'outgoingLight += mirrored() * day.a;\n' : ''}#include <opaque_fragment>`,
          )
      }
      material.customProgramCacheKey = () => `room-light-${n}-${w}-${a}-${mirror}`
    },
  }
}
