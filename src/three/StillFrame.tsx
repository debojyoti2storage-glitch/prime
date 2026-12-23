import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { samplePlan, stillProgress } from '../lib/stillFrame'

const SAMPLES = 64
/** The finer picture fades in between these two steps. */
const FADE: [number, number] = [8, 28]
/** Light that reaches everywhere by bouncing, so shaded corners are dark but not black. */
const BOUNCE = 0.3
/** Longest acceptable time for one step, ms. Slower devices keep the ordinary picture. */
const TOO_SLOW = 140

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`

const addShader = /* glsl */ `
  uniform sampler2D uSum, uNew;
  uniform float uShare;
  varying vec2 vUv;
  void main() {
    // One very bright pixel must not leave a sparkle.
    gl_FragColor = vec4(mix(texture2D(uSum, vUv).rgb, min(texture2D(uNew, vUv).rgb, vec3(8.0)), uShare), 1.0);
  }`

const mixed = /* glsl */ `
  uniform sampler2D uLive, uSum;
  uniform float uFine;
  uniform vec2 uPixel;
  varying vec2 vUv;
  vec3 light(vec2 at) {
    return mix(texture2D(uLive, at).rgb, texture2D(uSum, at).rgb, uFine);
  }`

/** Keeps only what is brighter than white paint in the sun, in a small picture whose mip levels are the blur. */
const brightShader = /* glsl */ `
  ${mixed}
  void main() {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec3 c = min(light(vUv + (vec2(i % 2, i / 2) * 2.0 - 1.0) * uPixel), vec3(6.0));
      sum += c * smoothstep(0.9, 2.2, max(c.r, max(c.g, c.b)));
    }
    gl_FragColor = vec4(sum / 4.0, 1.0);
  }`

const gradeShader = /* glsl */ `
  uniform sampler2D uBright;
  uniform float uExposure, uGlow, uWarm;
  ${mixed}

  // Four readings between the dots of a level, so no squares show.
  vec3 halo(float level) {
    vec2 d = 0.5 * exp2(level) / vec2(textureSize(uBright, 0));
    return (textureLod(uBright, vUv + d, level).rgb + textureLod(uBright, vUv - d, level).rgb
      + textureLod(uBright, vUv + vec2(d.x, -d.y), level).rgb + textureLod(uBright, vUv + vec2(-d.x, d.y), level).rgb) / 4.0;
  }
  // Film curve by Krzysztof Narkowicz: deep shadows, highlights that roll off.
  vec3 film(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }
  float grain(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
  void main() {
    vec3 c = light(vUv);
    // Glow round bright glass and lamps.
    c += (halo(0.0) + halo(1.0) + halo(2.0) + halo(3.0) + halo(4.0)) / 5.0 * uGlow;
    c = film(c * uExposure);
    // Cooler shadows, warmer lights, a little more colour.
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, 1.14);
    c *= mix(vec3(0.95, 0.985, 1.06), vec3(1.035, 1.005, 0.95), smoothstep(0.05, 0.75, l) * uWarm + (1.0 - uWarm) * 0.5);
    vec2 q = vUv - 0.5;
    c *= 1.0 - dot(q, q) * 0.26;
    gl_FragColor = vec4(max(c, 0.0), 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 255.0;
  }`

const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false })

function makeKit() {
  const target = (samples: number, depthBuffer: boolean, mips: boolean) =>
    new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      samples,
      depthBuffer,
      generateMipmaps: mips,
      minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    })
  const add = material(addShader, { uSum: { value: null }, uNew: { value: null }, uShare: { value: 1 } })
  const grade = material(gradeShader, {
    uLive: { value: null }, uSum: { value: null }, uFine: { value: 0 },
    uExposure: { value: 1 }, uGlow: { value: 0.2 }, uWarm: { value: 1 }, uPixel: { value: new THREE.Vector2() }, uBright: { value: null },
  })
  const { uLive, uSum, uFine, uPixel } = grade.uniforms
  const pick = material(brightShader, { uLive: uLive!, uSum: uSum!, uFine: uFine!, uPixel: uPixel! })
  const kit = { live: target(4, true, false), shot: target(0, true, false), sums: [target(0, false, false), target(0, false, false)] as const, bright: target(0, false, true), add, pick, grade, quad: new FullScreenQuad(add) }
  return {
    ...kit,
    resize(w: number, h: number) {
      for (const t of [kit.live, kit.shot, ...kit.sums]) t.setSize(w, h)
      kit.bright.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
      grade.uniforms.uPixel!.value.set(1 / w, 1 / h)
    },
    dispose() {
      for (const t of [kit.live, kit.shot, kit.bright, ...kit.sums]) t.dispose()
      pick.dispose()
      add.dispose()
      grade.dispose()
      kit.quad.dispose()
    },
  }
}

export interface StillFrameProps {
  sun: React.RefObject<THREE.DirectionalLight | null>
  sky: React.RefObject<THREE.HemisphereLight | null>
  /** Anything that changes the picture without moving the camera. */
  signature: string
  /** What the shadows from the sky have to cover: centre and half its width, metres. */
  centre?: [number, number, number]
  reach?: number
  exposure?: number
  glow?: number
  /** 1 by day, less when the light is already coloured. */
  warm?: number
  /** Share of the sky's light that reaches everywhere; the rest comes from single spots of the sky and throws shadows. */
  bounce?: number
}

/**
 * Takes over the drawing in full quality: film-like colours while moving, and once the view is still
 * a finer picture with soft shadows, built up over about a second. Then it stops, to save the battery.
 */
export function StillFrame({ sun, sky, signature, centre = [0, 0, 0], reach = 115, exposure = 1, glow = 0.2, warm = 1, bounce = BOUNCE }: StillFrameProps) {
  const kit = useMemo(() => makeKit(), [])
  useEffect(() => () => kit.dispose(), [kit])
  // For reviews: ?still=off leaves the finer picture out, ?still=24 makes it with that many steps however slow it is.
  const mode = useMemo(() => new URLSearchParams(window.location.search).get('still'), [])
  const plan = useMemo(() => samplePlan(Number(mode) || SAMPLES), [mode])
  const s = useRef({ step: -1, key: '', view: new THREE.Matrix4(), lens: new THREE.Matrix4(), size: new THREE.Vector2(), at: 0, slow: 0, off: mode === 'off' })
  const invalidate = useThree((st) => st.invalidate)

  // Counts everything drawn for one picture, not only the last step.
  const renderer = useThree((st) => st.gl)
  useEffect(() => {
    renderer.info.autoReset = false
    return () => {
      renderer.info.autoReset = true
    }
  }, [renderer])

  useEffect(() => {
    invalidate()
  }, [signature, exposure, glow, warm, invalidate])

  useFrame(({ gl, scene, camera }) => {
    const me = s.current
    const { live, shot, sums, bright, add, pick, grade, quad } = kit
    const cam = camera as THREE.PerspectiveCamera
    const size = gl.getDrawingBufferSize(new THREE.Vector2())
    const resized = !size.equals(me.size)
    if (resized) {
      kit.resize(size.x, size.y)
      me.size.copy(size)
    }
    cam.updateMatrixWorld()
    // A floor that is still moving asks for new shadows on every frame.
    const changed = resized || gl.shadowMap.needsUpdate || me.key !== signature || !me.view.equals(cam.matrixWorld) || !me.lens.equals(cam.projectionMatrix)
    const u = grade.uniforms
    u.uExposure!.value = exposure
    u.uGlow!.value = glow
    u.uWarm!.value = warm
    const now = performance.now()
    gl.info.reset()
    // Without a sun (rooms in the evening) the ordinary picture is the final one.
    const plain = me.off || !sun.current || !sky.current

    if (changed || me.step < 0) {
      me.key = signature
      me.view.copy(cam.matrixWorld)
      me.lens.copy(cam.projectionMatrix)
      if (me.step > 0) gl.shadowMap.needsUpdate = true // the last shadow picture was seen from somewhere in the sky
      me.step = 0
      me.slow = 0
      stillProgress.done = false
      gl.setRenderTarget(live)
      gl.clear()
      gl.render(scene, cam)
      gl.setRenderTarget(null)
      u.uFine!.value = 0
    } else if (!plain && sun.current && sky.current && me.step < plan.length) {
      if (me.step > 1 && me.step < 7) me.slow += now - me.at
      if (me.step === 7 && me.slow / 5 > TOO_SLOW && !Number(mode)) me.off = true
      const sample = plan[me.step]!
      const restore = lightFrom(sample, sun.current, sky.current, centre, reach, bounce)
      cam.setViewOffset(size.x, size.y, sample.shift[0], sample.shift[1], size.x, size.y)
      gl.shadowMap.needsUpdate = true
      gl.setRenderTarget(shot)
      gl.clear()
      gl.render(scene, cam)
      restore()
      cam.clearViewOffset()
      const [from, to] = me.step % 2 ? [sums[1], sums[0]] : [sums[0], sums[1]]
      add.uniforms.uSum!.value = from.texture
      add.uniforms.uNew!.value = shot.texture
      add.uniforms.uShare!.value = 1 / (me.step + 1)
      quad.material = add
      gl.setRenderTarget(to)
      quad.render(gl)
      gl.setRenderTarget(null)
      me.step++
      u.uSum!.value = to.texture
      u.uFine!.value = me.step >= plan.length ? 1 : THREE.MathUtils.smoothstep(me.step, ...FADE)
    }
    me.at = now
    u.uLive!.value = live.texture
    u.uSum!.value ??= sums[0].texture
    quad.material = pick
    gl.setRenderTarget(bright)
    quad.render(gl)
    gl.setRenderTarget(null)
    u.uBright!.value = bright.texture
    quad.material = grade
    quad.render(gl)
    if (plain || me.step >= plan.length) stillProgress.done = true
    else invalidate()
  }, 1)
  return null
}

/** Points the sun light at one spot of the sun or the sky, and returns how to put it back. */
function lightFrom(sample: ReturnType<typeof samplePlan>[number], sun: THREE.DirectionalLight, sky: THREE.HemisphereLight, centre: [number, number, number], reach: number, bounce: number) {
  const cam = sun.shadow.camera
  const old = {
    at: sun.position.clone(), colour: sun.color.clone(), strength: sun.intensity, target: sun.target.position.clone(), shade: sun.shadow.intensity,
    sky: sky.color.clone(), edges: [cam.left, cam.right, cam.top, cam.bottom, cam.far] as const,
  }
  sky.color.multiplyScalar(bounce)
  if (sample.sun) {
    const away = sun.position.clone().sub(sun.target.position)
    const far = away.length()
    away.normalize().add(new THREE.Vector3(...sample.wobble)).setLength(far)
    sun.position.copy(sun.target.position).add(away)
    sun.intensity *= sample.sun
  } else {
    sun.target.position.set(...centre)
    sun.position.set(...sample.ray).multiplyScalar(reach * 1.4).add(sun.target.position)
    sun.color.copy(old.sky)
    sun.intensity = sky.intensity * sample.sky * (1 - bounce)
    sun.shadow.intensity = 1
    ;[cam.left, cam.right, cam.top, cam.bottom, cam.far] = [-reach, reach, reach, -reach, reach * 2.8]
  }
  cam.updateProjectionMatrix()
  sun.target.updateMatrixWorld()
  return () => {
    sun.position.copy(old.at)
    sun.color.copy(old.colour)
    sun.intensity = old.strength
    sun.target.position.copy(old.target)
    sun.target.updateMatrixWorld()
    sun.shadow.intensity = old.shade
    sky.color.copy(old.sky)
    ;[cam.left, cam.right, cam.top, cam.bottom, cam.far] = old.edges
    cam.updateProjectionMatrix()
  }
}
