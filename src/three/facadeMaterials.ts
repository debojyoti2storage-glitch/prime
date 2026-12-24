/** Paint, plaster and glass of the building. The walls are painted by where they stand, so no part needs its own texture. */
import * as THREE from 'three'
import { CURTAIN, FINISH, ZONES, type Pane, type PlasterBox } from './facade'
import type { Dial } from './lamps'

const PAINT = {
  white: '#f8f5ee',
  field: '#c4bfb8',
  band: '#6d6a6c',
  violet: '#3d356c',
  warm: '#e9dfd1',
  tile: '#a3998c',
  cooler: '#e9e8e3',
  oak: '#c48f5b',
}

const rgb = (hex: string) => {
  const c = new THREE.Color(hex)
  return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4)).join(', ')})`
}
const upper = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()
const defines = (prefix: string, values: Record<string, string | number>) =>
  Object.entries(values)
    .map(([k, v]) => `#define ${prefix}_${upper(k)} ${typeof v === 'number' ? v.toFixed(4) : rgb(v)}`)
    .join('\n')
const CONSTANTS = [defines('P', PAINT), defines('Z', ZONES), defines('F', FINISH), defines('C', CURTAIN)].join('\n')
const head = (lite: boolean) => `${lite ? '#define LITE\n' : ''}${CONSTANTS}\n`

/** A shape with one entry of `aPart` (bottom, finish, lamp) and `aTint` (colour, strength) for every copy. */
export function plasterGeometry(shape: THREE.BufferGeometry, parts: PlasterBox[]): THREE.BufferGeometry {
  shape.setAttribute('aPart', new THREE.InstancedBufferAttribute(new Float32Array(parts.flatMap((p) => [p.bottom, p.finish, p.lamp ?? 0])), 3))
  shape.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4))
  return shape
}

/** A box with its top as a separate material group (1), so the walls (0) can be pushed back a touch. */
export function wallShape(): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1)
  g.clearGroups()
  g.addGroup(0, 12, 0)
  g.addGroup(12, 6, 1)
  g.addGroup(18, 18, 0)
  return g
}

/** Sunshade as cast on site: the top slopes down to a thinner front edge and the ends taper in. Its wall side is at -z. */
export function hoodShape(): THREE.BufferGeometry {
  const a = [[-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.08, 0.5], [-0.5, 0.08, 0.5], [-0.465, -0.5, -0.5], [0.465, -0.5, -0.5], [0.465, -0.5, 0.5], [-0.465, -0.5, 0.5]]
  const faces = [[0, 3, 2, 1], [3, 7, 6, 2], [4, 5, 6, 7], [1, 2, 6, 5], [0, 4, 7, 3]]
  const position = faces.flatMap(([p, q, r, s]) => [p, q, r, p, r, s].flatMap((i) => a[i!]!))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.computeVertexNormals()
  return g
}

const plasterVertex = /* glsl */ `
  attribute vec3 aPart;
  attribute vec4 aTint;
  varying vec3 vAt, vSide, vLocal, vUnit;
  varying vec4 vTint;
  varying vec4 vPart; // height above the floor, finish, lamp, distance from the top of the part
`
const plasterFragment = /* glsl */ `
  uniform sampler2D uPlaster;
  uniform float uLamps;
  varying vec3 vAt, vSide, vLocal, vUnit;
  varying vec4 vTint;
  varying vec4 vPart;
  float glowOfLamp = 0.0, polish = 0.0;
  vec2 onWall() {
    vec3 s = abs(vSide);
    return s.x > 0.6 ? vAt.zy : s.z > 0.6 ? vAt.xy : vAt.xz;
  }
  float between(float v, float lo, float hi) {
    float w = fwidth(v) + 1e-4;
    return smoothstep(lo - w, lo + w, v) * (1.0 - smoothstep(hi - w, hi + w, v));
  }
  // x: 1 inside a balcony. y: how deep in the shade of a recess.
  vec2 recess(float ax, float az) {
    if (az > Z_BLOCK_EDGE) {
      if (ax < Z_ROAD_BALCONY_X + 0.02 && az < Z_ROAD_WALL - 0.04 && az > Z_ROAD_BALCONY_Z - 0.22) return vec2(1.0, (Z_ROAD_WALL - az) / 1.2);
      // Faces that look into the gap between the two kinds of flat.
      return vec2(0.0, az < Z_BLOCK_EDGE + 0.6 ? 0.25 * smoothstep(Z_END_WALL, 3.0, ax) : 0.0);
    }
    if (az < Z_SIDE_BALCONY_Z + 0.02 && ax < Z_SIDE_WALL - 0.04 && ax > Z_SIDE_BALCONY_X - 0.22) return vec2(1.0, (Z_SIDE_WALL - ax) / 1.2);
    return vec2(0.0, 0.25 * smoothstep(Z_SIDE_WALL + 0.5, 2.0, ax));
  }
  vec3 wallPaint(float ax, float az, float h, bool inBalcony) {
    if (inBalcony) return P_WARM;
    vec3 banded = mix(P_WHITE, P_BAND, between(h, Z_BAND_LOW, Z_BAND_HIGH));
    float groove = 1.0 - 0.3 * between(mod(h + 0.75, 1.5), 0.74, 0.765);
    if (az > Z_BLOCK_EDGE) {
      if (az > Z_ROAD_WALL + 0.03) return P_VIOLET;
      if (ax > Z_END_WALL + 0.03) return P_FIELD * groove;
      if (ax > Z_BAND_FROM) return banded;
      return az > Z_ROAD_WALL - 0.3 && ax < Z_ROAD_BALCONY_X + 0.7 ? P_WHITE : P_FIELD;
    }
    if (az > Z_NOTCH_WALL + 0.03) return P_FIELD * groove;
    if (ax > Z_SIDE_BALCONY_X - 2.8) return az < Z_SIDE_BALCONY_Z + 0.5 ? P_WHITE : banded;
    return P_FIELD;
  }
`
const plasterPaint = /* glsl */ `
  {
    vec3 side = abs(vSide);
    vec2 flatAt = onWall();
    float ax = abs(vAt.x), az = abs(vAt.z), h = vPart.x, finish = floor(vPart.y + 0.5);
    bool upright = side.y < 0.6;
    // The edge of a slab is the top of the storey below.
    if (finish < 0.5 && h < 0.0) h += 3.0;
    vec2 deep = recess(ax, az);
    bool inBalcony = deep.x > 0.5;
    vec3 paint = finish < 1.5 ? wallPaint(ax, az, h, inBalcony)
      : finish == F_VIOLET ? P_VIOLET
      : finish == F_TILE ? P_TILE
      : finish == F_COOLER ? P_COOLER
      : finish == F_FIELD ? P_FIELD
      : finish == F_RECESS ? P_BAND * 0.8
      : finish == F_DOOR ? P_OAK
      : P_WHITE;
    bool satin = paint == P_VIOLET;
    if (finish == F_TILE) paint *= 1.0 - 0.25 * (1.0 - between(mod(vAt.x, 0.6), 0.008, 0.592) * between(mod(vAt.z, 0.6), 0.008, 0.592));
    if (finish == F_COOLER && upright) {
      // Round fan behind a grille on the long side.
      float r = length(vec2(side.x > 0.6 ? vLocal.z : vLocal.x, vLocal.y) - vec2(-0.12, 0.0));
      paint *= mix(1.0, 0.24 + 0.2 * step(0.5, fract(r * 26.0)), 1.0 - smoothstep(0.215, 0.225, r));
    }
    if (finish == F_DOOR && upright) {
      // Sideways grain between two thin steel lines, and a darker frame.
      float across = abs(side.x > 0.6 ? vLocal.z : vLocal.x);
      paint *= 0.93 + 0.1 * step(across, 0.23) * sin(h * 190.0) * sin(h * 47.0);
      paint = mix(paint, vec3(0.62), between(across, 0.225, 0.24));
      paint *= 1.0 - 0.25 * step(0.385, across);
    }
    vec3 worn = texture2D(uPlaster, vec2(flatAt.x / 6.0, flatAt.y / 11.0)).rgb;
    float shade = 1.0 + (worn.g - 0.5) * 0.16;
    // Shadow gap where one storey was cast on the next.
    if (upright && finish < 1.5) shade *= 1.0 - 0.3 * between(h, -1.0, 0.018);
    vec3 grime = vec3(1.0);
    polish = satin ? 0.42 : 0.08 * (worn.g - 0.3);
    #ifndef LITE
      float near = exp(-vViewPosition.z * vViewPosition.z / 1600.0);
      float grain = texture2D(uPlaster, flatAt / 0.9).r - 0.5;
      shade += grain * 0.2 * (0.25 + 0.75 * near) * (satin ? 0.35 : 1.0);
      polish += grain * 0.3 * near;
      if (upright && finish < 3.5) {
        // Rain marks: down from each floor line, and below a sill.
        float run = smoothstep(0.42, 0.72, worn.b);
        float dirt = run * 0.2 * exp(-max(2.8 - h, 0.0) * 1.3);
        if (finish == F_UNDER_WINDOW) dirt += ((0.04 + run * 0.36) * exp(-vPart.w * 2.6) + 0.18 * exp(-vPart.w * 16.0)) * (1.0 - smoothstep(0.36, 0.5, abs(side.x > 0.6 ? vUnit.z : vUnit.x)));
        dirt *= satin ? 0.5 : 1.0;
        grime = mix(vec3(1.0), vec3(0.47, 0.42, 0.35), clamp(dirt, 0.0, 0.6));
        polish -= dirt * 0.3;
      }
    #endif
    float corner = 1.0 - (inBalcony ? 0.16 * clamp(deep.y, 0.0, 1.0) + 0.14 * exp(-max(2.8 - h, 0.0) * 5.0) : deep.y * 0.7);
    if (finish == F_RECESS) corner = 0.75;
    if (finish == F_SOFFIT) corner = 0.88;
    diffuseColor.rgb = mix(paint, vTint.rgb, vTint.a) * shade * corner * grime;
    glowOfLamp = vPart.z * uLamps * (finish == F_SOFFIT ? 0.62 : inBalcony && finish != F_TILE ? 0.42 * smoothstep(-0.6, 2.8, h) : 0.0);
  }
`

export interface FacadeDials {
  /** Strength of the lamps: 0 by day. */
  lamps: Dial
  /** Daylight that reaches a room behind the glass. */
  indoors: Dial
  zenith: { value: THREE.Color }
  horizon: { value: THREE.Color }
}

export function plasterMaterial(texture: THREE.Texture, dials: FacadeDials, lite: boolean, pushedBack = false) {
  const m = lite ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 })
  if (pushedBack) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPlaster: { value: texture }, uLamps: dials.lamps })
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${plasterVertex}\nvoid main() {`).replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      mat4 stand = modelMatrix * instanceMatrix;
      float tall = length(instanceMatrix[1].xyz);
      vAt = (stand * vec4(position, 1.0)).xyz;
      vSide = normalize(mat3(stand) * normal);
      vLocal = position * vec3(length(instanceMatrix[0].xyz), tall, length(instanceMatrix[2].xyz));
      vPart = vec4(aPart.x + (position.y + 0.5) * tall, aPart.yz, (0.5 - position.y) * tall);
      vUnit = position;
      vTint = aTint;`,
    )
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${head(lite)}${plasterFragment}\nvoid main() {`)
      .replace('#include <color_fragment>', plasterPaint)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - polish, 0.3, 1.0);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * glowOfLamp;')
    if (!lite)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `{
          // Trowel marks: tilt the surface by the slope of the grain, only where it can be seen.
          float near = exp(-vViewPosition.z * vViewPosition.z / 900.0);
          vec3 s = abs(vSide);
          vec2 p = onWall() / 0.9;
          float e = 0.006;
          float g0 = texture2D(uPlaster, p).r;
          vec2 slope = vec2(texture2D(uPlaster, p + vec2(e, 0.0)).r - g0, texture2D(uPlaster, p + vec2(0.0, e)).r - g0) * (polish > 0.3 ? 0.18 : 0.55) * near;
          vec3 tilt = s.x > 0.6 ? vec3(0.0, slope.y, slope.x) : s.z > 0.6 ? vec3(slope, 0.0) : vec3(slope.x, 0.0, slope.y);
          normal = normalize(normal - mat3(viewMatrix) * tilt);
        }`,
      )
  }
  m.customProgramCacheKey = () => `plaster-${lite ? 'lite' : 'full'}`
  return m
}

export function paneGeometry(panes: Pane[]): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1)
  g.setAttribute('aPane', new THREE.InstancedBufferAttribute(new Float32Array(panes.flatMap((p) => [p.curtain, p.open, p.seed, p.lit ? 1 : 0])), 4))
  g.setAttribute('aSill', new THREE.InstancedBufferAttribute(new Float32Array(panes.map((p) => p.bottom)), 1))
  return g
}

const paneFragment = /* glsl */ `
  uniform sampler2D uPlaster;
  uniform vec3 uZenith, uHorizon;
  uniform float uLamps, uIndoors;
  varying vec3 vAt, vSide;
  varying vec4 vPane;
  varying vec4 vGlass; // across, up from the bottom edge, width, height
  varying float vSill;

  // What stands behind the glass: a plain room, seen in true perspective though nothing is built.
  vec3 room(vec2 at, vec3 d, float seed, vec3 light, float lampOn) {
    vec3 from = vec3(at.x, vSill + at.y, 0.0);
    vec3 lo = vec3(-1.9 - seed, 0.0, 0.0), hi = vec3(2.9 - seed, 2.75, 3.3);
    float dx = abs(d.x) < 1e-3 ? 1e-3 : d.x, dy = abs(d.y) < 1e-3 ? 1e-3 : d.y;
    vec3 t = vec3(((dx > 0.0 ? hi.x : lo.x) - from.x) / dx, ((dy > 0.0 ? hi.y : lo.y) - from.y) / dy, hi.z / d.z);
    float far = min(t.x, min(t.y, t.z));
    vec3 hit = from + d * far;
    vec3 c = vec3(0.62, 0.57, 0.48);
    if (far == t.y) c = dy > 0.0 ? vec3(0.75, 0.73, 0.68) : vec3(0.42, 0.37, 0.31);
    else if (far == t.z) {
      float a = hit.x + seed * 1.6 - 0.9;
      if (hit.y < 2.1 && abs(a) < 0.45) c = vec3(0.2, 0.13, 0.09); // a door
      else if (abs(a + 1.35) < 0.42 && abs(hit.y - 1.62) < 0.27) c = mix(vec3(0.12, 0.2, 0.24), vec3(0.5, 0.3, 0.16), step(0.5, fract(seed * 5.0))); // a picture
      else if (hit.y < 0.82 && abs(a + 1.5) < 0.95) c = vec3(0.24, 0.2, 0.18); // the back of a sofa
    } else if (hit.y < 2.0 && abs(hit.z - 2.3) < 0.7 && seed > 0.5) c = vec3(0.3, 0.19, 0.11); // a cupboard
    // Daylight fades with depth; lamplight pools under the ceiling light.
    vec3 off = hit - vec3(0.5 * (lo.x + hi.x), 2.5, 1.7);
    return c * light * mix(exp(-hit.z * 0.75), 0.3 + 1.5 / (1.0 + 0.55 * dot(off, off)), lampOn);
  }
`
const paneLook = /* glsl */ `
  {
    vec3 n = normalize(vSide);
    vec3 right = vec3(n.z, 0.0, -n.x);
    vec3 look = normalize(vAt - cameraPosition);
    vec3 d = vec3(dot(look, right), look.y, max(-dot(look, n), 0.03));
    float W = vGlass.z, H = vGlass.w, u = vGlass.x, v = vGlass.y, seed = vPane.z;
    bool frosted = H < 1.0;

    // Aluminium frame: round the edge, and between the sliding panels.
    float panels = W > 3.0 ? 4.0 : W > 0.95 && !frosted ? 2.0 : 1.0;
    float panel = W / panels;
    float fromLeft = u + W * 0.5;
    float soft = fwidth(fromLeft) + fwidth(v);
    float bar = min(min(fromLeft, W - fromLeft), min(v * (H > 2.0 ? 0.55 : 1.0), H - v)) - 0.05;
    if (panels > 1.0) bar = min(bar, abs(fromLeft - panel * clamp(floor(fromLeft / panel + 0.5), 1.0, panels - 1.0)) - 0.028);
    float frame = 1.0 - smoothstep(-0.5 * soft, 0.5 * soft + 0.002, bar);
    float bead = 1.0 - smoothstep(0.0, 0.03 + soft, bar);

    float lampOn = vPane.w * uLamps;
    vec3 lamp = mix(vec3(1.0, 0.58, 0.26), vec3(1.0, 0.74, 0.46), fract(seed * 13.0));
    vec3 light = mix(vec3(0.62, 0.66, 0.68) * uIndoors, lamp * 1.5, lampOn);
    vec3 behind;
    vec3 cloth = vec3(0.0);
    if (frosted) {
      float slat = fract(v / 0.1);
      cloth = vec3(0.50, 0.56, 0.57) * (0.5 + 0.5 * smoothstep(0.0, 0.7, slat)) * (1.0 - 0.5 * smoothstep(0.88, 0.95, slat));
      behind = cloth * lamp * lampOn * 0.7;
    } else {
      #ifdef LITE
        behind = light * mix(0.11, 0.4, lampOn) * vec3(0.9, 0.85, 0.75);
      #else
        behind = room(vec2(u, v), d, seed, light, lampOn);
      #endif
      // Curtains hang a little behind the glass, so they shift as you move past.
      float cu = u + clamp(d.x / d.z, -2.0, 2.0) * 0.07;
      float kind = floor(vPane.x + 0.5);
      float hang = kind == C_PAIR ? smoothstep(vPane.y - 0.01, vPane.y + 0.01, abs(cu + (seed - 0.5) * 0.3) / (W * 0.5))
        : kind == C_DRAWN ? 1.0 : kind == C_BLIND ? step(H * vPane.y, v) : 0.0;
      if (hang > 0.0) {
        float fold = kind == C_BLIND ? 0.8 + 0.2 * smoothstep(0.1, 0.5, fract(v / 0.06)) : 0.72 + 0.28 * sin(cu * 46.0 + 2.5 * sin(cu * 11.0 + seed * 20.0));
        float pick = fract(seed * 7.3);
        vec3 dye = pick < 0.4 ? vec3(0.72, 0.67, 0.57) : pick < 0.6 ? vec3(0.45, 0.40, 0.33) : pick < 0.8 ? vec3(0.34, 0.41, 0.45) : vec3(0.55, 0.36, 0.26);
        cloth = dye * fold * hang;
        behind = mix(behind, cloth * (light * 0.35 + lamp * lampOn * 0.85), hang);
      }
    }
    // The hood above and the wall round the glass keep the edges of the pane darker.
    float tucked = mix(0.6, 1.0, smoothstep(0.0, 0.4, H - v)) * mix(0.8, 1.0, smoothstep(0.0, 0.16, W * 0.5 - abs(u)));

    // Each pane sits a little differently, so each mirrors another bit of sky.
    float own = fract(seed * 31.0 + floor(fromLeft / panel) * 0.37);
    vec3 bent = normalize(n + right * (own - 0.5) * 0.06 + vec3(0.0, (fract(own * 17.0) - 0.5) * 0.06, 0.0));
    vec3 r = reflect(look, bent);
    vec3 sky = mix(uHorizon, uZenith, 1.0 - exp(-max(r.y, 0.0) * 3.2));
    #ifndef LITE
      if (r.y > 0.02) {
        float puff = texture2D(uPlaster, r.xz / (r.y + 0.16) * vec2(0.11, 0.17) + 0.37).g;
        sky = mix(sky, mix(uHorizon, vec3(1.0), 0.5), smoothstep(0.5, 0.72, puff) * smoothstep(0.02, 0.2, r.y) * 0.8);
      }
    #endif
    float along = atan(r.x, r.z) * 5.0;
    float skyline = 0.05 + 0.07 * (0.5 + 0.5 * sin(along * 1.7)) * (0.6 + 0.4 * sin(along * 4.3 + 1.0));
    sky = mix(vec3(0.16, 0.18, 0.15) * (0.25 + 0.75 * uIndoors), sky, smoothstep(skyline - 0.015, skyline + 0.015, r.y));
    float mirror = 0.16 + 0.12 * own + 0.72 * pow(1.0 - max(dot(-look, bent), 0.0), 3.5);
    if (frosted) mirror *= 0.4;

    diffuseColor.rgb = mix(cloth * (1.0 - mirror) * (frosted ? 0.8 : 0.45) * tucked, vec3(0.022, 0.021, 0.022) * (1.0 + 1.5 * fract(seed * 3.0)), frame);
    #ifndef LITE
      roughnessFactor = mix(frosted ? 0.35 : 0.07, 0.42, frame);
    #endif
    totalEmissiveRadiance += mix(behind * tucked * vec3(0.90, 0.98, 0.96), sky, mirror) * (1.0 - frame) * (1.0 - 0.45 * bead);
  }
`

export function paneMaterial(texture: THREE.Texture, dials: FacadeDials, lite: boolean) {
  const m = lite ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0 })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPlaster: { value: texture }, uLamps: dials.lamps, uIndoors: dials.indoors, uZenith: dials.zenith, uHorizon: dials.horizon })
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec4 aPane;\nattribute float aSill;\nvarying vec3 vAt, vSide;\nvarying vec4 vPane, vGlass;\nvarying float vSill;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vAt = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        vSide = normal;
        vPane = aPane;
        vSill = aSill;
        vec3 size = vec3(instanceMatrix[0][0], instanceMatrix[1][1], instanceMatrix[2][2]);
        vec3 across = vec3(normal.z, 0.0, -normal.x);
        vGlass = vec4(dot(position * size, across), (position.y + 0.5) * size.y, dot(size, abs(across)), size.y);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${head(lite)}${paneFragment}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', paneLook)
  }
  m.customProgramCacheKey = () => `pane-${lite ? 'lite' : 'full'}`
  return m
}
