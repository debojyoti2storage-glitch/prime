/**
 * Fetches the free 3D models and materials (Poly Haven, CC0: no fee, no credit needed) and shrinks them for the site.
 * `npm run models` makes src/assets/models/*.glb and src/assets/surfaces/*.webp. The originals stay in node_modules/.cache/models.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Logger, NodeIO, type Document } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, flatten, join as joinMeshes, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

const CACHE = 'node_modules/.cache/models'
const HEADERS = { 'User-Agent': 'asset-browser/1.0' }

/** `triangles`: how many to keep. `size`: edge of its pictures. `only`: names of the parts to keep, when a set holds several things. */
const MODELS: Record<string, { from: string; triangles: number; size: number; only?: RegExp }> = JSON.parse(readFileSync('scripts/models.json', 'utf8')).models
const SURFACES: Record<string, { from: string; size: number; grey?: boolean }> = JSON.parse(readFileSync('scripts/models.json', 'utf8')).surfaces

async function fetchTo(url: string, file: string) {
  if (existsSync(file) && statSync(file).size > 0) return
  const r = await fetch(url, { headers: HEADERS })
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, Buffer.from(await r.arrayBuffer()))
}

const filesOf = async (id: string) => (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: HEADERS })).json()

const trianglesIn = (doc: Document) =>
  doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION')!.getCount()) / 3, 0)

async function model(name: string, io: NodeIO) {
  const { from, triangles, size, only } = MODELS[name]!
  const dir = join(CACHE, from)
  const entry = join(dir, `${from}.gltf`)
  if (!existsSync(entry)) {
    const { url, include } = (await filesOf(from)).gltf['1k'].gltf
    await Promise.all(Object.entries(include as Record<string, { url: string }>).map(([path, f]) => fetchTo(f.url, join(dir, path))))
    await fetchTo(url, entry)
  }
  const doc = await io.read(entry)
  if (only) for (const n of doc.getRoot().listNodes()) if (n.getMesh() && !new RegExp(only).test(n.getName())) n.dispose()
  await doc.transform(prune(), dedup(), flatten(), joinMeshes({ keepNamed: false }), weld())
  const before = trianglesIn(doc)
  if (before > triangles) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: triangles / before, error: 0.02 }))
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 78 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  const out = `src/assets/models/${name}.glb`
  await io.write(out, doc)
  const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
  for (const n of (await io.read(entry)).getRoot().listNodes()) {
    if (!n.getMesh() || (only && !new RegExp(only).test(n.getName()))) continue
    const m = n.getWorldMatrix()
    for (const p of n.getMesh()!.listPrimitives()) {
      const a = p.getAttribute('POSITION')!
      for (let i = 0; i < a.getCount(); i++) {
        const [x, y, z] = a.getElement(i, [] as number[]) as [number, number, number]
        for (let k = 0; k < 3; k++) {
          const v = m[k]! * x + m[4 + k]! * y + m[8 + k]! * z + m[12 + k]!
          box.min[k] = Math.min(box.min[k]!, v)
          box.max[k] = Math.max(box.max[k]!, v)
        }
      }
    }
  }
  console.log(name.padEnd(12), `${Math.round(statSync(out).size / 1024)} KB`, `${before} -> ${Math.round(trianglesIn(doc))} triangles`, 'size', box.max.map((v, k) => (v - box.min[k]!).toFixed(2)).join(' x '), 'min', box.min.map((v) => v.toFixed(2)).join(','))
}

async function surface(name: string) {
  const { from, size, grey } = SURFACES[name]!
  const files = await filesOf(from)
  for (const [kind, key] of [['colour', 'Diffuse'], ['normal', 'nor_gl']] as const) {
    const source = join(CACHE, from, `${kind}.jpg`)
    await fetchTo(files[key]['1k'].jpg.url, source)
    let picture = sharp(source).resize(size, size)
    // Near-white, so that the site can tint one weave in many colours.
    if (grey && kind === 'colour') {
      const { mean } = (await sharp(source).greyscale().stats()).channels[0]!
      picture = picture.greyscale().linear(0.9, 215 - mean * 0.9)
    }
    const out = `src/assets/surfaces/${name}-${kind}.webp`
    await picture.webp({ quality: kind === 'normal' ? 70 : 74 }).toFile(out)
    console.log(name, kind, `${Math.round(statSync(out).size / 1024)} KB`)
  }
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
for (const d of [CACHE, 'src/assets/models', 'src/assets/surfaces']) mkdirSync(d, { recursive: true })
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
io.setLogger(new Logger(Logger.Verbosity.ERROR))
const wanted = process.argv.slice(2)
for (const name of Object.keys(MODELS)) if (!wanted.length || wanted.includes(name)) await model(name, io)
for (const name of Object.keys(SURFACES)) if (!wanted.length || wanted.includes(name)) await surface(name)
