import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { project } from '../data'
import { LOOKS, sunDirection, type TimeOfDay } from '../lib/daylight'

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    // Turns with the camera but never moves, and sits behind everything else.
    vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
    gl_Position = vec4(p.xy, p.w * 0.999999, p.w);
  }`

const fragmentShader = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uGlow, uSun;
  uniform float uGlowStrength;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 3.2));
    float towards = max(dot(normalize(vec3(d.x, 0.0001, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
    float band = smoothstep(0.0, 0.16, h) * exp(-h * 3.6);
    c = mix(c, uGlow, clamp(uGlowStrength * band * (0.25 + 0.75 * towards * towards), 0.0, 0.9));
    gl_FragColor = vec4(c, 1.0);
    // No tone mapping: three.js does not tone map the haze either, and the two have to meet.
    #include <colorspace_fragment>
  }`

function skyMaterial(time: TimeOfDay): THREE.ShaderMaterial {
  const look = LOOKS[time]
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
      uSun: { value: new THREE.Vector3(...sunDirection(time, project.orientation.roadBearing)) },
    },
  })
}

/** The sky all round. Drawn last among the solid things, so what hides it costs nothing. */
export function Sky({ time }: { time: TimeOfDay }) {
  const material = useMemo(() => skyMaterial(time), [time])
  useEffect(() => () => material.dispose(), [material])
  return (
    <mesh renderOrder={5} frustumCulled={false} material={material} raycast={() => null}>
      <sphereGeometry args={[1, 32, 24]} />
    </mesh>
  )
}

/** Lets windows mirror the sky. Left out in the lighter look. */
export function SkyReflections({ time, intensity }: { time: TimeOfDay; intensity: number }) {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl)
    const room = new THREE.Scene()
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skyMaterial(time))
    dome.frustumCulled = false
    room.add(dome)
    const target = generator.fromScene(room, 0, 0.1, 10)
    scene.environment = target.texture
    scene.environmentIntensity = intensity
    invalidate()
    return () => {
      scene.environment = null
      target.dispose()
      dome.geometry.dispose()
      dome.material.dispose()
      generator.dispose()
    }
  }, [gl, scene, time, intensity, invalidate])
  return null
}
