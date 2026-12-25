import * as T from 'three'
// #ifdef H5
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder.module.js'
import bundled from '../../assets/model3.glb?url'
// #endif
// #ifdef MP-WEIXIN
import { MeshoptDecoder as jsDecoder } from 'meshoptimizer/meshopt_decoder_reference.js'
declare const wx: any
declare const require: { async(path: string): Promise<() => Promise<ArrayBuffer>> }
// #endif
const base = (import.meta.env.VITE_3D_MODEL_BASE || '').replace(/\/$/, '')
export const model = {
  rotation: -Math.PI / 2,
  paint: 'Paint_Color',
  port: [-2.025, 0.825, -0.823],
  url: base + '/model3.glb?v=1',
}

export async function loadCar(canvas: any, anisotropy: number) {
  // #ifdef H5
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base ? model.url : bundled))
    .scene
  // #endif
  // #ifdef MP-WEIXIN
  const data = await new Promise<ArrayBuffer>((resolve, reject) => {
    if (base)
      wx.request({
        url: model.url,
        responseType: 'arraybuffer',
        success: (r) => (r.statusCode === 200 ? resolve(r.data) : reject(Error('model HTTP'))),
        fail: reject,
      })
    else {
      // Native Mini Program async dependency: fetch the owning package before reading assets.
      require
        .async('../subpackages/drives/model-reader.js')
        .then((read) => read())
        .then(resolve, reject)
    }
  })
  return decodeModel(data, canvas, anisotropy)
  // #endif
}
// #ifdef MP-WEIXIN
// Restricted to the bundled asset's ASCII JSON, triangle primitives and quantized attributes.
// No DOM, Blob URL, Worker or browser WebAssembly dependency.
export async function decodeModel(data: ArrayBuffer, canvas: any, anisotropy = 1) {
  const length = new DataView(data).getUint32(12, true)
  if (length > 500000 || length + 28 > data.byteLength) throw Error('Invalid model')
  let json = ''
  for (const c of new Uint8Array(data, 20, length)) json += String.fromCharCode(c)
  const g = JSON.parse(json),
    offset = length + 28
  const views = g.bufferViews.map((v) => {
    const e = v.extensions?.EXT_meshopt_compression
    if (!e) return new Uint8Array(data, offset + v.byteOffset, v.byteLength)
    const out = new Uint8Array(v.byteLength)
    jsDecoder.decodeGltfBuffer(
      out,
      e.count,
      e.byteStride,
      new Uint8Array(data, offset + e.byteOffset, e.byteLength),
      e.mode,
      e.filter,
    )
    return out
  })
  const normals = new Set(g.materials.map(m => m.normalTexture?.index))
  const textures = await Promise.all(
    g.textures.map(
      (t, i) =>
        new Promise<any>((resolve) => {
          const image = canvas.createImage()
          const bytes = views[g.images[t.extensions.EXT_texture_webp.source].bufferView]
          const timer = setTimeout(() => {
            image.onload = null
            console.warn('WebP timeout', i)
            resolve(null)
          }, 4000)
          image.onload = () => {
            clearTimeout(timer)
            const tex = new T.Texture(image)
            tex.flipY = false
            tex.colorSpace = normals.has(i) ? T.NoColorSpace : T.SRGBColorSpace
            // Bundled sampler uses REPEAT and trilinear mipmaps. WebGL1 needs POT images.
            if (T.MathUtils.isPowerOfTwo(image.width) && T.MathUtils.isPowerOfTwo(image.height)) {
              tex.wrapS = tex.wrapT = T.RepeatWrapping
              tex.anisotropy = anisotropy
            } else {
              tex.generateMipmaps = false
              tex.minFilter = T.LinearFilter
            }
            tex.needsUpdate = true
            resolve(tex)
          }
          image.onerror = () => {
            clearTimeout(timer)
            console.warn('WebP unavailable', i)
            resolve(null)
          }
          image.src =
            'data:image/webp;base64,' +
            wx.arrayBufferToBase64(data.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
        }),
    ),
  )
  const materials = g.materials.map((m) => {
    const p = m.pbrMetallicRoughness,
      f = p.baseColorFactor || [1, 1, 1, 1]
    const mat = new T.MeshStandardMaterial({
      color:
        !textures[p.baseColorTexture?.index] && p.baseColorTexture
          ? new T.Color(0x24272b)
          : new T.Color(...f.slice(0, 3)),
      metalness: m.name === 'Tire1Mtl' && !textures[2] ? 0 : (p.metallicFactor ?? 1),
      roughness: p.roughnessFactor ?? 1,
      transparent: m.alphaMode === 'BLEND',
      depthWrite: m.alphaMode !== 'BLEND',
      opacity: f[3],
      side: T.DoubleSide,
      map: textures[p.baseColorTexture?.index] || null,
      normalMap: textures[m.normalTexture?.index] || null,
      emissive: new T.Color(...(m.emissiveFactor || [0, 0, 0])),
      emissiveMap: textures[m.emissiveTexture?.index] || null,
      emissiveIntensity:
        m.emissiveTexture && !textures[m.emissiveTexture.index]
          ? 0
          : (m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1),
    })
    mat.name = m.name
    return mat
  })
  function attr(index: number) {
    const a = g.accessors[index],
      view = g.bufferViews[a.bufferView],
      bytes = views[a.bufferView]
    const Typed = { 5122: Int16Array, 5123: Uint16Array, 5126: Float32Array }[a.componentType]
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type],
      stride = view.byteStride / Typed.BYTES_PER_ELEMENT || size
    const values = new Typed(bytes.buffer, bytes.byteOffset + (a.byteOffset || 0), a.count * stride)
    return stride === size
      ? new T.BufferAttribute(values, size, !!a.normalized)
      : new T.InterleavedBufferAttribute(new T.InterleavedBuffer(values, stride), size, 0, !!a.normalized)
  }
  const root = new T.Group()
  for (const n of g.nodes.filter((n) => n.mesh != null)) {
    const group = new T.Group()
    group.position.fromArray(n.translation)
    group.scale.fromArray(n.scale)
    group.name = n.name
    for (const p of g.meshes[n.mesh].primitives) {
      const geo = new T.BufferGeometry()
      geo.setIndex(attr(p.indices))
      for (const k of Object.keys(p.attributes))
        geo.setAttribute(
          { POSITION: 'position', NORMAL: 'normal', TANGENT: 'tangent', TEXCOORD_0: 'uv' }[k],
          attr(p.attributes[k]),
        )
      group.add(new T.Mesh(geo, materials[p.material]))
    }
    root.add(group)
  }
  return root
}
// #endif
