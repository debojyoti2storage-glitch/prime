import { describe, expect, it } from 'vitest'
import { slimFiber, threeElements } from '../scripts/slim'

describe('leaving unused parts of the 3D library out of the download', () => {
  it('finds the 3D elements the code draws with', () => {
    expect(threeElements('<mesh ref={a}><boxGeometry args={[1]} /></mesh><ul><li>x</li></ul><primitive object={o} /><Scene />')).toEqual(['BoxGeometry', 'Mesh'])
  })
  it('hands only those to React Three Fiber', () => {
    expect(slimFiber('React.useMemo(() => extend(THREE), []);', ['Mesh', 'Fog'])).toBe('React.useMemo(() => extend({ Mesh: THREE.Mesh, Fog: THREE.Fog }), []);')
  })
  it('leaves the library whole when a new version no longer looks the same', () => {
    expect(slimFiber('extendAll()', ['Mesh'])).toBeNull()
  })
  it('knows the elements of this project', async () => {
    const { projectElements } = await import('../scripts/slim')
    expect(projectElements()).toEqual(expect.arrayContaining(['InstancedMesh', 'Group', 'DirectionalLight', 'HemisphereLight', 'Fog', 'MeshStandardMaterial']))
  })
})
