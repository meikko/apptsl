import * as THREE from 'three'
import { drivingRoad, chargingStation, softenShadow } from './motion'
import { daylight, type StudioPhase } from './daylight'
import { loadCar, model } from './model'
import { PAINT_SPECS } from '../utils/vehicleAppearance'
import type { PaintCode, VehicleStateKind } from '../services/types'

// Adapted from AutoFrame 360 studioScene.ts. Keep the target to release the full PMREM allocation.
function buildAutomotiveStudioEnvironment(renderer: THREE.WebGLRenderer) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer)
  const room = new THREE.Scene()
  room.background = new THREE.Color(0.045, 0.052, 0.065)
  function panel(w: number, h: number, x: number, y: number, z: number, color: THREE.Color) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color }))
    card.position.set(x, y, z)
    card.lookAt(0, 0, 0)
    room.add(card)
  }
  // A bright roof, a long warm shoulder line, cool edge cards, and black negative fill.
  panel(6.8, 7.6, 0, 5.5, -1, new THREE.Color(4.3, 4.4, 4.6))
  panel(11, 1.25, 5, 1.4, 1, new THREE.Color(4.8, 3.12, 1.52))
  panel(10, 0.38, 5, -0.7, 0, new THREE.Color(1.6, 1.03, 0.55))
  panel(9, 2.2, -5, 2.5, 0, new THREE.Color(2.3, 2.7, 3.3))
  panel(8, 1.1, 0, 2.2, -6, new THREE.Color(2.6, 2.9, 3.2))
  panel(7, 0.65, 0, 1.5, 6, new THREE.Color(1.8, 1.62, 1.36))
  panel(14, 14, 0, -5, 0, new THREE.Color(0.17, 0.16, 0.15))
  try {
    return pmremGenerator.fromScene(room, 0.026)
  } finally {
    release(room)
    pmremGenerator.dispose()
  }
}

function release(root: THREE.Object3D) {
  const disposed = new Set()
  root.traverse((o: any) => {
    o.geometry?.dispose()
    const m = o.material
    if (!m || disposed.has(m)) return
    disposed.add(m)
    for (const t of Object.values(m) as any[])
      if (t?.isTexture && !disposed.has(t)) {
        disposed.add(t)
        t.dispose()
        t.image?.close?.()
      }
    m.dispose()
  })
}
function supportsStudioMap(renderer: THREE.WebGLRenderer) {
  const { extensions, capabilities } = renderer
  if (capabilities.maxTextureSize < 1024 || capabilities.precision !== 'highp') return false
  if (capabilities.isWebGL2) {
    if (!extensions.has('EXT_color_buffer_float') && !extensions.has('EXT_color_buffer_half_float')) return false
  } else if (!extensions.has('OES_texture_half_float') ||
             !extensions.has('OES_texture_half_float_linear')) return false

  // WebGL1 may expose renderable half floats implicitly via OES_texture_half_float.
  const gl = renderer.getContext()
  if (gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) < 1024) return false
  if (!capabilities.isWebGL2) extensions.has('EXT_color_buffer_half_float')
  const probe = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  try {
    renderer.setRenderTarget(probe)
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
  } catch {
    return false
  } finally {
    renderer.setRenderTarget(null)
    probe.dispose()
  }
}

// Reuse the baked cards, cooling their reflected light after sunset.
function studioHighlights(material: THREE.MeshStandardMaterial, rich: boolean, night: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night
    shader.fragmentShader = 'uniform float night;\n' + shader.fragmentShader
    if (rich) {
      const maps = '#include <lights_fragment_maps>'
      shader.fragmentShader = shader.fragmentShader.replace(maps, `
        #include <lights_fragment_maps>
        #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
          vec3 tint = vec3(.78,.92,1.09);
          radiance = mix(radiance, tint*dot(radiance,vec3(.3,.6,.1)), night*.84);
          #ifdef USE_CLEARCOAT
            clearcoatRadiance = mix(clearcoatRadiance, tint*dot(clearcoatRadiance,vec3(.3,.6,.1)), night*.84);
          #endif
        #endif
      `)
      return
    }
    // Analytic softboxes on devices without a filterable HDR target.
    // r160 MeshStandard and Physical share meshphysical, before ACES and sRGB.
    const anchor = '#include <opaque_fragment>'
    if (!shader.fragmentShader.includes(anchor)) {
      console.warn('Studio reflection hook unavailable', THREE.REVISION)
      return
    }
    shader.fragmentShader = shader.fragmentShader.replace(anchor, `
      vec3 eyeDir = normalize(vViewPosition);
      vec3 rayWS = inverseTransformDirection(reflect(-eyeDir, normal), viewMatrix);
      float edgeF = pow(1.0 - clamp(dot(normal, eyeDir), 0.0, 1.0), 3.0);
      float blurF = clamp(roughness, 0.1, 0.8);
      float widthF = 0.12 + blurF * 0.57;
      float stripe = 1.0 - smoothstep(0.01, widthF, abs(rayWS.y - 0.26));
      float warmSide = smoothstep(-0.75, 0.85, rayWS.x);
      float roofBox = smoothstep(0.67 - blurF * 0.46, 0.94, rayWS.y);
      float horizonF = 1.0 - smoothstep(0.0, 0.62, abs(rayWS.y + 0.14));
      vec3 cards = mix(vec3(0.085,0.115,0.16), vec3(0.186,0.139,0.088), warmSide * (1.0-night)) * stripe;
      cards += vec3(0.115,0.134,0.16) * roofBox + vec3(0.021,0.023,0.028) * horizonF;
      float coatF = 1.0;
      #ifdef USE_CLEARCOAT
        coatF = 0.49 + clearcoat * 1.14;
      #endif
      outgoingLight += (cards * (0.92 + edgeF * 0.55) + edgeF * vec3(0.04,0.053,0.072))
                     * coatF * (1.0 - 0.92 * blurF);
      #include <opaque_fragment>
    `)
  }
}

export function studio(
  canvas: any,
  width: number,
  height: number,
  dpr: number,
  maxDpr: number,
  onPhase: (phase: StudioPhase) => void,
  fail: (e: unknown) => void,
  onBounds: (side: number, top: number, bottom: number) => void,
) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100)
  const opts = { antialias: true, alpha: true }
  // #ifdef MP-WEIXIN
  canvas.addEventListener ??= () => {}
  canvas.removeEventListener ??= () => {}
  const context = canvas.getContext('webgl', opts)
  if (!context) throw Error('WebGL unavailable')
  Object.assign(opts, { context })
  // #endif
  const renderer = new THREE.WebGLRenderer({ canvas, ...opts })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace
  let env: THREE.WebGLRenderTarget | undefined
  let rich = supportsStudioMap(renderer)
  let anisotropy = 1
  // #ifdef H5
  renderer.setPixelRatio(Math.min(2, dpr))
  // #endif
  // #ifdef MP-WEIXIN
  const gl = renderer.getContext()
  const msaa = gl.getContextAttributes?.()?.antialias && gl.getParameter(gl.SAMPLES) > 1
  anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1)
  // #endif
  if (rich) {
    try {
      env = buildAutomotiveStudioEnvironment(renderer)
      renderer.setRenderTarget(env)
      const context = renderer.getContext()
      if (context.checkFramebufferStatus(context.FRAMEBUFFER) !== context.FRAMEBUFFER_COMPLETE ||
          context.getError() !== context.NO_ERROR) throw Error('Studio PMREM incomplete')
      scene.environment = env.texture
    } catch {
      env?.dispose()
      env = undefined
      rich = false
    } finally {
      renderer.setRenderTarget(null)
    }
  }
  if (import.meta.env.DEV) console.info('Studio', {
    rich, webgl2: renderer.capabilities.isWebGL2, precision: renderer.capabilities.precision,
    maxTextureSize: renderer.capabilities.maxTextureSize,
    halfFloat: renderer.capabilities.isWebGL2 || renderer.extensions.has('OES_texture_half_float'),
    linear: renderer.capabilities.isWebGL2 || renderer.extensions.has('OES_texture_half_float_linear'),
    colorHalf: renderer.extensions.has('EXT_color_buffer_half_float'),
  })
  const light = daylight(scene, rich, queue, onPhase)
  // Turn the road, port, shadow and vehicle as one, keeping the studio fixed.
  const rig = new THREE.Group()
  scene.add(rig)
  const road = drivingRoad(light.bufferHeight, light.night)
  const station = chargingStation(light.bufferHeight)
  rig.add(road.mesh, station.group)
  function plane(w: number, h: number, color: number, y: number, parent: THREE.Object3D) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false }))
    softenShadow(mesh.material, light.bufferHeight)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = y
    parent.add(mesh)
    return mesh
  }
  const shadow = plane(6, 2.95, 0, 0.001, rig)
  const cast = plane(6.4, 3.1, 0x352820, 0, rig)
  const baseShadow = plane(0.84, 0.82, 0, 0, station.post)
  baseShadow.material.map = shadowMap(false)
  baseShadow.material.opacity = 0.56
  baseShadow.renderOrder = -2
  function shadowMap(contact: boolean) {
    const pixels = new Uint8Array(128 * 64 * 4)
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 128; x++) {
        const u = Math.abs(x - 63.5), v = Math.abs(y - 31.5)
        const r = (u / 47) ** 4 + (v / 20) ** 4
        const axle = x < 64 ? 29.7 : 31.8
        const tyre = Math.exp(-((u - axle) ** 2)/26 - ((v - 17.5) ** 2)/5)
        const i = (128 * y + x) * 4
        pixels[i] = pixels[i+1] = pixels[i+2] = 255
        pixels[i+3] = contact ? Math.min(248, 166*Math.exp(-r) + 156*tyre) : 216*Math.exp(-r*0.86)
      }
    const map = new THREE.DataTexture(pixels, 128, 64)
    map.magFilter = map.minFilter = THREE.LinearFilter
    map.needsUpdate = true
    return map
  }
  shadow.material.map = shadowMap(true)
  cast.material.map = shadowMap(false)
  const cool = new THREE.Color(0x455366), warm = new THREE.Color(0x543c2c)
  cast.renderOrder = -2
  shadow.renderOrder = -1
  const rad = Math.PI / 180
  const clamp = THREE.MathUtils.clamp
  const defaultPitch = 4.3 * rad
  let yaw = 45 * rad, pitch = defaultPitch, zoom = 1
  let vx = 0, vy = 0, restoring = false, drag = false
  let visible = true, dead = false, ready = false, frame = 0, last = 0
  const silhouette: THREE.Vector3[] = []
  const postBounds = [-0.25,0.25].flatMap(x => [-0.25,0.25].flatMap(z =>
    [0,1.37].map(y => station.post.position.clone().add(new THREE.Vector3(x,y,z)))))
  const view = new THREE.Matrix4()
  const point = new THREE.Vector3()
  let dirty = true, boundsPending = false
  let side = 4, top = 22, bottom = 10
  function frameCar() {
    rig.rotation.y = -Math.PI / 2 - yaw
    rig.updateMatrix()
    const aim = 0.99 - 0.26 * Math.sin(pitch) ** 2
    camera.position.set(0, aim + 10.6 * Math.sin(pitch), 10.6 * Math.cos(pitch))
    camera.lookAt(0, aim, 0)
    camera.updateMatrixWorld()
    view.multiplyMatrices(camera.matrixWorldInverse, rig.matrix)
    // Fit perspective-projected samples, not a box whose empty corners shrink the car.
    let left = 0, right = 0, high = 0, low = 0
    const extra = state === 'charging' ? postBounds.length : 0
    for (let i = 0; i < silhouette.length + extra; i++) {
      const v = silhouette[i] || postBounds[i - silhouette.length]
      point.copy(v).applyMatrix4(view)
      const x = point.x / -point.z
      left = Math.min(left, x)
      right = Math.max(right, x)
      high = Math.max(high, point.y / -point.z)
      low = Math.max(low, point.y / point.z)
    }
    const half = Math.max(
      0.213 / camera.aspect,
      (right - left) / (1.78 * camera.aspect),
      Math.max(high, low) / 0.88,
    ) / zoom
    side = Math.max(2, Math.round(47 - 25 * (right-left) / (half*camera.aspect)))
    top = Math.max(6, Math.round(47 - 50 * high / half))
    bottom = Math.max(4, Math.round(47 - 50 * low / half))
    boundsPending = true
    camera.fov = 2 * Math.atan(half) / rad
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = (left+right) / (2*half*camera.aspect)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    light.frameSky(camera, yaw, pitch)
    dirty = false
  }
  let state: VehicleStateKind,
    paint: PaintCode = 'solid_black'
  const coatings: THREE.MeshPhysicalMaterial[] = []
  function coat() {
    const p = PAINT_SPECS[paint] || PAINT_SPECS.solid_black
    for (const m of coatings) {
      m.color.set(p.hex)
      m.clearcoat = p.clearcoat
      m.clearcoatRoughness = p.clearcoatRoughness
      m.roughness = p.roughness
      m.metalness = rich ? p.metallic : p.metallic * 0.42
    }
  }
  let request = (cb: any) => canvas.requestAnimationFrame(cb),
    cancel = (id: number) => canvas.cancelAnimationFrame(id)
  // #ifdef H5
  request = (cb) => window.requestAnimationFrame(cb)
  cancel = (id) => window.cancelAnimationFrame(id)
  // #endif
  function queue() {
    if (!dead && visible && ready && !frame) frame = request(draw)
  }
  function draw() {
    frame = 0
    if (!visible || dead) return
    const now = Date.now()
    if (now >= last && now - last < 30) {
      queue()
      return
    }
    const dt = clamp((now - last) / 1000, 0, 0.06)
    last = now
    const changing = light.step(now)
    if (restoring) {
      const target = (state === 'charging' ? 139 : 45) * rad
      const a = Math.atan2(Math.sin(target-yaw), Math.cos(target-yaw))
      const k = 1 - Math.exp(-13*dt)
      yaw += a*k
      pitch += (defaultPitch-pitch)*k
      zoom += (1-zoom)*k
      restoring = Math.abs(a) + Math.abs(defaultPitch-pitch) + Math.abs(1-zoom) > 0.001
      dirty = true
    } else if (!drag && Math.abs(vx)+Math.abs(vy) > 0.008) {
      yaw += vx*dt
      pitch = clamp(pitch+vy*dt, 3*rad, 85*rad)
      vx *= Math.exp(-6*dt)
      vy *= Math.exp(-6*dt)
      dirty = true
    }
    if (dirty) frameCar()
    for (const m of coatings) m.envMapIntensity = PAINT_SPECS[paint].envMapIntensity * (1 - light.night.value * 0.235)
    // Update the touch target only once the view settles, not on every mini-program frame.
    if (boundsPending && !drag && !restoring && Math.abs(vx)+Math.abs(vy) <= 0.008) {
      boundsPending = false
      onBounds(side, top, bottom)
    }
    // Project away from the world-space key, then undo the rig yaw exactly once.
    const source = light.key.position
    const reach = .42 / source.y
    cast.position.set(-source.x*reach, 0, -source.z*reach).applyAxisAngle(rig.up, -rig.rotation.y)
    cast.scale.set(1 + Math.abs(cast.position.x)*.24, 1 + Math.abs(cast.position.z)*.46, 1)
    const coolMix = light.shade.value
    cast.material.color.copy(warm).lerp(cool, coolMix)
    cast.material.opacity = (0.35 - 0.08*coolMix - 0.012*source.y) * (1 - 0.8*light.night.value)
    shadow.material.opacity = 0.94 + 0.06*light.night.value
    road.mesh.visible = state === 'driving'
    station.group.visible = state === 'charging'
    if (road.mesh.visible) road.step(dt)
    if (station.group.visible) station.step(dt, coolMix, light.night.value)
    try {
      renderer.render(scene, camera)
    } catch (e) {
      dispose()
      fail(e)
      return
    }
    if (road.mesh.visible || station.group.visible || changing || restoring ||
        (!drag && Math.abs(vx)+Math.abs(vy) > 0.008)) queue()
  }
  function resize(w: number, h: number) {
    if (dead || !w || !h) return
    // #ifdef MP-WEIXIN
    // Keep logical size and hit testing in CSS pixels. Three owns the buffer and viewport.
    renderer.setPixelRatio(Math.min(dpr, maxDpr + (msaa ? 0 : 0.15), Math.sqrt(1200000 / (w*h))))
    // #endif
    renderer.setSize(w, h, false)
    const { drawingBufferWidth, drawingBufferHeight } = renderer.getContext()
    light.bufferHeight.value = drawingBufferHeight || canvas.height
    // #ifdef MP-WEIXIN
    if (drawingBufferWidth && drawingBufferHeight &&
        (drawingBufferWidth !== canvas.width || drawingBufferHeight !== canvas.height)) {
      const ratio = renderer.getPixelRatio()
      renderer.setViewport(0, 0, drawingBufferWidth / ratio, drawingBufferHeight / ratio)
    }
    // #endif
    camera.aspect = w / h
    dirty = true
    queue()
  }
  function reset() {
    vx = vy = 0
    restoring = true
    queue()
  }
  function dispose() {
    if (dead) return
    dead = true
    if (frame) cancel(frame)
    light.watchClock(false)
    release(scene)
    env?.dispose()
    renderer.dispose()
  }
  resize(width, height)
  loadCar(canvas, anisotropy)
    .then((root) => {
      if (dead) {
        release(root)
        return
      }
      root.rotation.x = model.rotation
      const bounds = new THREE.Box3().setFromObject(root, true),
        center = bounds.getCenter(new THREE.Vector3())
      root.position.set(-center.x, -bounds.min.y, -center.z)
      root.updateMatrixWorld(true)
      rig.add(root)
      root.traverse((o: any) => {
        if (!o.isMesh) return
        const pos = o.geometry.attributes.position
        for (let i = 0; i < pos.count; i += 32) {
          silhouette.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld))
        }
        const mat = o.material
        mat.envMapIntensity = 1.15
        if (mat.name === 'Geoextwindow0021Mtl') {
          studioHighlights(mat, rich, light.night)
          mat.roughness = 0.105
          mat.opacity = 0.46
          mat.envMapIntensity = 1.45
        }
        if (mat.name === 'Tire1Mtl') {
          mat.roughness = 0.72
          mat.metalness = 0.09
        }
        if (mat.name === model.paint) {
          const m = new THREE.MeshPhysicalMaterial({
            dithering: true,
            side: THREE.DoubleSide,
          })
          studioHighlights(m, rich, light.night)
          o.material = m
          coatings.push(m)
          mat.dispose()
        }
      })
      road.attach(root)
      coat()
      ready = true
      queue()
    })
    .catch((e) => {
      if (!dead) {
        dispose()
        fail(e)
      }
    })
  return {
    select: light.select,
    dispose,
    resize,
    reset,
    update(s: VehicleStateKind, p: PaintCode) {
      if (s === 'charging' && state !== s) {
        if (ready) reset()
        else yaw = 139 * rad
      }
      if (state !== s) dirty = true
      state = s
      paint = p
      coat()
      queue()
    },
    show(v: boolean) {
      if (dead) return
      visible = v
      light.watchClock(v)
      if (!v && frame) {
        cancel(frame)
        frame = 0
      }
      queue()
    },
    start() {
      drag = true
      restoring = false
      vx = vy = 0
    },
    move(dx: number, dy: number, ms: number) {
      // Rig rotation subtracts yaw. Raising the camera already moves near points down.
      const x = -dx * 0.011, y = dy * 0.008
      yaw += x
      pitch = clamp(pitch+y, 3*rad, 85*rad)
      vx = clamp(x*1000/Math.max(12,ms), -5, 5)
      vy = clamp(y*1000/Math.max(12,ms), -3, 3)
      dirty = true
      queue()
    },
    pinch(scale: number) {
      vx = vy = 0
      zoom = clamp(zoom*scale, 0.8, 2.3)
      dirty = true
      queue()
    },
    end(ms: number) {
      drag = false
      if (ms > 90) vx = vy = 0
      queue()
    },
  }
}
