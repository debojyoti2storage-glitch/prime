// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { project } from '../data'
import { sunDirection, type Look, type TimeOfDay } from '../lib/daylight'

const vertexShader =  `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
    gl_Position = vec4(p.xy, p.w * 0.999999, p.w);
  }`

const fragmentShader =  `
  uniform vec3 uZenith, uHorizon, uGlow, uSun, uClouds, uShade, uDisc;
  uniform float uGlowStrength, uCover, uDiscSize, uStars;
  varying vec3 vDir;
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = p - i;
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float noise(vec3 p) {
    float i = floor(p.y), f = p.y - i;
    return mix(noise(p.xz + i * vec2(37.0, 17.0)), noise(p.xz + (i + 1.0) * vec2(37.0, 17.0)), f * f * (3.0 - 2.0 * f));
  }
  float puffs(vec3 p) {
    float sum = 0.0, size = 0.52;
    for (int i = 0; i < 5; i++) {
      sum += size * noise(p);
      p = vec3(1.6 * p.x - 1.2 * p.z, 2.03 * p.y, 1.2 * p.x + 1.6 * p.z) + 7.3;
      size *= 0.48;
    }
    return sum;
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 9.0));
    float towards = max(dot(normalize(vec3(d.x, 0.0001, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
    float band = smoothstep(0.0, 0.1, h) * exp(-h * 8.0);
    c = mix(c, uGlow, clamp(uGlowStrength * band * (0.25 + 0.75 * towards * towards), 0.0, 0.9));
    float off = distance(d, uSun);
    if (uStars > 0.0) {
      vec3 g = d * 85.0, cell = floor(g);
      float pick = hash(cell.xy + cell.z * 17.17);
      vec3 at = vec3(hash(cell.yz + 3.1), hash(cell.zx + 5.7), hash(cell.xy + 9.2)) * 0.6 + 0.2;
      float star = smoothstep(0.17, 0.0, distance(fract(g), at)) * step(0.86, pick) * (0.3 + 5.5 * (pick - 0.86));
      c += vec3(0.86, 0.91, 1.0) * star * uStars * smoothstep(0.03, 0.22, h);
    }
    c += uDisc * uGlowStrength * (0.3 * exp(-off * 16.0) + 0.16 * exp(-off * 4.5));
    float marks = 1.0 - uStars * 0.3 * smoothstep(0.4, 0.7, noise((d.xy - uSun.xy) / uDiscSize * 2.1 + 4.0));
    c = mix(c, uDisc * marks, smoothstep(uDiscSize, uDiscSize * 0.88, off));
    if (h > 0.01) {
      vec2 high = d.xz / (h + 0.3);
      float veil = puffs(vec3(high.x * 0.9 + high.y * 0.5, 2.0, high.y * 2.6 - high.x * 0.4) + 20.0);
      c = mix(c, uClouds, smoothstep(0.28, 0.95, veil) * 0.26 * smoothstep(0.05, 0.4, h));
      vec3 at = vec3(d.x, h * 2.7, d.z) * 5.2 + 5.0;
      float n = puffs(at);
      float edge = 1.0 - uCover + 0.34 * smoothstep(0.1, 0.55, h) * smoothstep(0.85, 0.6, uCover);
      float deep = max(n - edge, 0.0);
      float cloud = smoothstep(0.0, 0.24, deep) * smoothstep(0.0, 0.14, h);
      vec3 light = normalize(uSun + vec3(0.0, 0.7, 0.0)) * vec3(1.0, 1.6, 1.0);
      float lit = clamp(0.72 + (n - puffs(at + light * 0.4)) * 2.2 - deep * 0.5, 0.0, 1.0);
      vec3 body = mix(uShade, uClouds, lit);
      body += uDisc * uGlowStrength * (1.0 - cloud) * exp(-off * 3.2) * 0.45;
      c = mix(c, mix(body, uHorizon, 0.7 * exp(-h * 7.0)), cloud * 0.9);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`

export function skyMaterial(time: TimeOfDay, look: Look): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(look.zenith) },
      uHorizon: { value: new THREE.Color(look.horizon) },
      uGlow: { value: new THREE.Color(look.glow) },
      uGlowStrength: { value: look.glowStrength },
      uClouds: { value: new THREE.Color(look.clouds) },
      uCover: { value: look.cover },
      uShade: { value: new THREE.Color(look.shade) },
      uDisc: { value: new THREE.Color(look.disc) },
      uDiscSize: { value: look.discSize },
      uStars: { value: look.stars },
      uSun: { value: new THREE.Vector3(...sunDirection(time, project.orientation.roadBearing)) },
    },
  })
}

export function skyLight(gl: THREE.WebGLRenderer, time: TimeOfDay, look: Look): THREE.WebGLCubeRenderTarget {
  const generator = new THREE.PMREMGenerator(gl)
  const room = new THREE.Scene()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skyMaterial(time, look))
  dome.frustumCulled = false
  room.add(dome)
  const target = generator.fromScene(room, 0, 0.1, 10)
  dome.geometry.dispose()
  dome.material.dispose()
  generator.dispose()
  return target
}
