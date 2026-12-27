<template>
  <view class="map-container">
    <!-- #ifdef H5 -->
    <view v-if="amapReady" ref="amapEl" class="map-surface" />
    <view v-else ref="sandboxBox" class="map-surface sandbox-surface">
      <view class="zoom-controls">
        <view class="zoom-btn" @click.stop="zoomBy(1.25)"><text>+</text></view>
        <view class="zoom-btn" @click.stop="zoomBy(0.8)"><text>−</text></view>
        <view class="zoom-btn" @click.stop="resetView"><text>复位</text></view>
      </view>
    </view>
    <!-- #endif -->

    <!-- #ifdef MP-WEIXIN -->
    <map
      id="apptsl-route-map"
      class="map-surface"
      :latitude="mpCenter.lat"
      :longitude="mpCenter.lng"
      :scale="followCar ? mpScale : undefined"
      @regionchange="regionChanged"
      :polyline="mpPolylines"
      :markers="mpMarkers"
      :include-points="followCar ? [] : mpIncludePoints"
      :enable-3D="true"
      :show-compass="true"
      @markertap="onMpMarkerTap"
    />
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, shallowRef, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  getTrackColor,
  type MergedTrackPoint,
  type MergedWaypoint,
  type TrackColorMode,
} from '../utils/routeMerge'

const props = withDefaults(
  defineProps<{
    points: MergedTrackPoint[]
    waypoints: MergedWaypoint[]
    marker?: MergedTrackPoint
    currentIndex: number
    colorMode: TrackColorMode
    followCar: boolean
    playing: boolean
    segmentBreaks: number[]
  }>(),
  {
    currentIndex: 0,
    colorMode: 'speed',
    followCar: false,
    segmentBreaks: () => [],
  },
)

const emit = defineEmits<{
  (e: 'waypointClick', wp: MergedWaypoint): void
}>()

const current = computed(() => props.marker || props.points[props.currentIndex])
// A sample colours its incoming edge. Never merge across a break.
const runs = computed(() => {
  const pts = props.points
  const cuts = new Set(props.segmentBreaks)
  const lines: { start: number; end: number; color: string }[] = []
  for (let i = 1; i < pts.length; i++) {
    if (cuts.has(i) || pts[i].breakBefore || pts[i-1].segment !== pts[i].segment) continue
    const color = getTrackColor(pts[i], props.colorMode)
    const last = lines[lines.length-1]
    if (last && last.end === i-1 && last.color === color) last.end = i
    else lines.push({ start: i-1, end: i, color })
  }
  return lines
})

// #ifdef MP-WEIXIN
import { motionPath } from '../utils/mapMotion'
const instance = getCurrentInstance()
const mpScale = ref(15)
function regionChanged(event: any) {
  const detail = event.detail || {}
  const source = detail.causedBy || event.causedBy
  if ((detail.type || event.type) === 'end' && (source === 'scale' || source === 'gesture') &&
      Number.isFinite(detail.scale)) mpScale.value = detail.scale
}
const position = shallowRef(current.value)
const focus = shallowRef(current.value)
const mpCenter = computed(() => (props.followCar && focus.value) || props.points[0] || { lat: 30.8, lng: 121.0 })
let context: any
let previous = current.value
let movedAt = 0
let revision = 0
let native = true
onMounted(() => {
  try {
    context = uni.createMapContext('apptsl-route-map', instance?.proxy)
  } catch { native = false }
})
onBeforeUnmount(() => { revision++; context = undefined })

// Publish static markers once. While playing, send short native path segments
// at most 6.25 times/s. Manual seeks, missing fixes and pauses snap immediately.
watch([current, () => props.playing, () => props.followCar], ([next, playing, follow], [, wasPlaying, wasFollowing]) => {
  const now = Date.now()
  const continuous = playing && wasPlaying && follow === wasFollowing && next && previous
  if (continuous && now - movedAt < 160) return
  const id = ++revision
  const path = continuous && native && context?.moveAlong
    ? motionPath(props.points, props.segmentBreaks, previous, next) : null
  movedAt = now
  previous = next
  if (follow) focus.value = next
  if (!path) {
    position.value = next
    return
  }
  function fallback() {
    if (revision !== id) return
    native = false
    position.value = next
  }
  try {
    context.moveAlong({ markerId: 999, path, duration: 150, autoRotate: true, fail: fallback })
  } catch { fallback() }
}, { flush: 'post' })

const mpIncludePoints = computed(() => {
  const step = Math.max(1, Math.floor(props.points.length / 40))
  return props.points.filter((_, i) => i % step === 0 || i === props.points.length - 1).map((p) => ({ latitude: p.lat, longitude: p.lng }))
})

const mpPolylines = computed(() => runs.value.map(({ start, end, color }) => ({
  points: props.points.slice(start,end+1).map(p => ({ latitude: p.lat, longitude: p.lng })),
  color, width: 5,
})))

const stops = computed(() => props.waypoints.map((wp, idx) => ({
    id: idx + 1,
    iconPath: wp.kind === 'start' ? '/subpackages/drives/static/start.png' : '/subpackages/drives/static/end.png',
    width: 24, height: 24, anchor: { x: 0.5, y: 0.5 },
    latitude: wp.lat,
    longitude: wp.lng,
    title: wp.title,
    callout: {
      content: wp.title,
      color: '#24486d',
      bgColor: '#ffffff',
      borderRadius: 10,
      padding: 6,
      display: 'BYCLICK',
    },
  })))
const mpMarkers = computed(() => {
  const markers: any[] = stops.value.slice()
  const cur = position.value
  if (cur) {
    markers.push({
      id: 999,
      iconPath: '/subpackages/drives/static/car.png',
      width: 32, height: 32, anchor: { x: 0.5, y: 0.5 },
      latitude: cur.lat,
      longitude: cur.lng,
      rotate: Number.isFinite(cur.heading) ? cur.heading : 0,
      title: cur.speedKmh == null ? '—' : `${cur.speedKmh} km/h`,
    })
  }
  return markers
})

function onMpMarkerTap(e: any) {
  const id = Number(e?.detail?.markerId || 0)
  const wp = props.waypoints[id - 1]
  if (wp) emit('waypointClick', wp)
}

// #endif

// ---- H5 Sandbox & AMap JS API 2.0 ----
// #ifdef H5
const amapKey = (import.meta.env.VITE_AMAP_KEY as string | undefined) || ''
const amapSecurity = (import.meta.env.VITE_AMAP_SECURITY_CODE as string | undefined) || ''

const amapReady = ref(false)

const amapEl = ref<any>(null)
const sandboxBox = ref<any>(null)
let sandboxCanvas: HTMLCanvasElement | null = null

function getDomEl(r: any): HTMLElement | null {
  if (!r) return null
  return (r.$el || r) as HTMLElement
}

let panX = 0
let panY = 0
let zoom = 1
let isPanning = false
let dragStartX = 0
let dragStartY = 0
let amapInstance: any = null
let amapCarMarker: any = null
let amapOverlays: any[] = []

function getBounds() {
  let minLat = Infinity
  let maxLat = -Infinity
  let minLng = Infinity
  let maxLng = -Infinity
  for (const p of props.points) {
    if (p.lat < minLat) minLat = p.lat
    if (p.lat > maxLat) maxLat = p.lat
    if (p.lng < minLng) minLng = p.lng
    if (p.lng > maxLng) maxLng = p.lng
  }
  if (!Number.isFinite(minLat)) {
    return { minLat: 29.8, maxLat: 31.3, minLng: 120.1, maxLng: 121.7 }
  }
  const latSpan = Math.max(0.018, maxLat - minLat)
  const lngSpan = Math.max(0.018, maxLng - minLng)
  return {
    minLat: minLat - latSpan * 0.18,
    maxLat: maxLat + latSpan * 0.18,
    minLng: minLng - lngSpan * 0.18,
    maxLng: maxLng + lngSpan * 0.18,
  }
}

const bounds = computed(getBounds)
function projectPoint(lat: number, lng: number, w: number, h: number) {
  const b = bounds.value
  const latRange = b.maxLat - b.minLat
  const lngRange = b.maxLng - b.minLng
  const cosLat = Math.cos(((b.minLat + b.maxLat) * 0.5 * Math.PI) / 180)
  const scaleX = (w - 48) / (lngRange * cosLat)
  const scaleY = (h - 68) / latRange
  const baseScale = Math.min(scaleX, scaleY) * zoom

  const midLat = (b.minLat + b.maxLat) / 2
  const midLng = (b.minLng + b.maxLng) / 2

  let anchorLat = midLat
  let anchorLng = midLng
  if (props.followCar && current.value) {
    anchorLat = current.value.lat
    anchorLng = current.value.lng
  }

  const x = w / 2 + (lng - anchorLng) * cosLat * baseScale + (props.followCar ? 0 : panX)
  const y = h / 2 - (lat - anchorLat) * baseScale + (props.followCar ? 0 : panY)
  return { x, y }
}

function ensureSandboxCanvas() {
  if (sandboxCanvas) return sandboxCanvas
  const host = getDomEl(sandboxBox.value)
  if (!host) return null
  const c = document.createElement('canvas')
  c.style.position = 'absolute'
  c.style.inset = '0'
  c.style.width = '100%'
  c.style.height = '100%'
  c.style.display = 'block'
  c.onpointerdown = onPanStart
  c.onpointermove = onPanMove
  c.onpointerup = onPanEnd
  c.onpointercancel = () => {
    isPanning = false
  }
  host.insertBefore(c, host.firstChild)
  sandboxCanvas = c
  return c
}

// Cache projected paths at a fixed origin. Following the marker only translates them.
let paths: { color: string; path: Path2D }[] = []
let pathKey = ''
function drawSandbox() {
  const canvas = ensureSandboxCanvas()
  const box = getDomEl(sandboxBox.value)
  if (!canvas || !box) return
  const rect = box.getBoundingClientRect()
  const w = Math.max(240, rect.width || 360)
  const h = Math.max(220, rect.height || 320)
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.save()
  ctx.scale(dpr, dpr)

  // Deep obsidian-blue cartographic backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85)
  bg.addColorStop(0, '#e1ecf9')
  bg.addColorStop(0.65, '#f1f6fb')
  bg.addColorStop(1, '#faf8f3')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle latitude/longitude radar grid
  ctx.strokeStyle = 'rgba(130, 165, 220, 0.06)'
  ctx.lineWidth = 1
  const gridGap = 36
  for (let gx = panX % gridGap; gx < w; gx += gridGap) {
    ctx.beginPath()
    ctx.moveTo(gx, 0)
    ctx.lineTo(gx, h)
    ctx.stroke()
  }
  for (let gy = panY % gridGap; gy < h; gy += gridGap) {
    ctx.beginPath()
    ctx.moveTo(0, gy)
    ctx.lineTo(w, gy)
    ctx.stroke()
  }

  const origin = props.points[0]
  if (!origin) { ctx.restore(); return }
  const anchor = projectPoint(origin.lat, origin.lng, w, h)
  const key = [w,h,zoom].join('/')
  if (pathKey !== key) {
    pathKey = key
    paths = runs.value.map(({ start, end, color }) => {
      const path = new Path2D()
      for (let i = start; i <= end; i++) {
        const p = props.points[i]
        const { x, y } = projectPoint(p.lat, p.lng, w, h)
        if (i === start) path.moveTo(x-anchor.x,y-anchor.y)
        else path.lineTo(x-anchor.x,y-anchor.y)
      }
      return { color, path }
    })
  }
  ctx.save()
  ctx.translate(anchor.x,anchor.y)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 4
  for (const { path, color } of paths) {
    ctx.strokeStyle = color
    ctx.stroke(path)
  }
  ctx.restore()

  // 2. Waypoints (Start / End)
  for (const wp of props.waypoints) {
    const pos = projectPoint(wp.lat, wp.lng, w, h)
    {
      const col = wp.kind === 'start' ? '#9a7439' : '#2563b3'
      ctx.fillStyle = col + '35'
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#304765'
      ctx.font = '11px -apple-system, "PingFang SC", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillText(wp.kind === 'start' ? '起' : '终', pos.x, pos.y - 11)
    }
  }

  // 3. Animated directional Tesla cursor
  const cur = current.value
  if (cur) {
    const pos = projectPoint(cur.lat, cur.lng, w, h)
    const speedCol = getTrackColor(cur, props.colorMode)
    // Outer pulse halo
    const halo = ctx.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, 22)
    halo.addColorStop(0, speedCol + 'bb')
    halo.addColorStop(1, speedCol + '00')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, 22, 0, Math.PI * 2)
    ctx.fill()

    // Directional chevron rotated by heading
    ctx.save()
    ctx.translate(pos.x, pos.y)
    ctx.rotate((cur.heading * Math.PI) / 180)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#090c14'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(0, -10)
    ctx.lineTo(7, 7)
    ctx.lineTo(0, 3.5)
    ctx.lineTo(-7, 7)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

let pressX = 0,
  pressY = 0
function onPanStart(e: PointerEvent) {
  sandboxCanvas?.setPointerCapture(e.pointerId)
  pressX = e.clientX
  pressY = e.clientY
  isPanning = true
  dragStartX = e.clientX
  dragStartY = e.clientY
}

function onPanMove(e: PointerEvent) {
  if (!isPanning) return
  panX += e.clientX - dragStartX
  panY += e.clientY - dragStartY
  dragStartX = e.clientX
  dragStartY = e.clientY
  drawSandbox()
}

function onPanEnd(e: PointerEvent) {
  if (isPanning && Math.hypot(e.clientX - pressX, e.clientY - pressY) < 4) {
    // Waypoint hit test
    const box = getDomEl(sandboxBox.value)
    if (box) {
      const rect = box.getBoundingClientRect()
      const cx = e.clientX - rect.left
      const cy = e.clientY - rect.top
      for (const wp of props.waypoints) {
        const pos = projectPoint(wp.lat, wp.lng, rect.width, rect.height)
        if (Math.hypot(pos.x - cx, pos.y - cy) < 20) {
          emit('waypointClick', wp)
          break
        }
      }
    }
  }
  isPanning = false
}

function zoomBy(factor: number) {
  zoom = Math.max(0.6, Math.min(8, zoom * factor))
  drawSandbox()
}

function resetView() {
  panX = 0
  panY = 0
  zoom = 1
  drawSandbox()
}

function tryInitAmap() {
  if (!amapKey) return
  if (amapSecurity) {
    ;(window as any)._AMapSecurityConfig = { securityJsCode: amapSecurity }
  }
  const existing = (window as any).AMap
  if (existing) {
    mountAmap(existing)
    return
  }
  const script = document.createElement('script')
  script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(amapKey)}`
  script.async = true
  script.onload = () => {
    if ((window as any).AMap) mountAmap((window as any).AMap)
  }
  document.head.appendChild(script)
}

function mountAmap(AMap: any) {
  amapReady.value = true
  nextTick(() => {
    const el = getDomEl(amapEl.value)
    if (!el) return
    const first = props.points[0]
    amapInstance = new AMap.Map(el, {
      zoom: 10,
      pitch: 38,
      viewMode: '3D',
      mapStyle: 'amap://styles/normal',
      center: first ? [first.lng, first.lat] : [121.47, 31.23],
    })
    renderAmapLayers(AMap)
  })
}

function renderAmapLayers(AMap: any) {
  if (!amapInstance) return
  if (amapOverlays.length) {
    amapInstance.remove(amapOverlays)
    amapOverlays = []
  }
  if (amapCarMarker) amapInstance.remove(amapCarMarker)
  amapCarMarker = null
  for (const { start, end, color } of runs.value) {
    const line = new AMap.Polyline({
      path: props.points.slice(start,end+1).map(p => [p.lng,p.lat]),
      strokeColor: color,
      strokeWeight: 5,
      strokeOpacity: 0.92,
    })
    amapOverlays.push(line)
  }
  for (const wp of props.waypoints) {
    const m = new AMap.Marker({
      position: [wp.lng, wp.lat],
      title: wp.title,
    })
    m.on('click', () => emit('waypointClick', wp))
    amapOverlays.push(m)
  }
  if (amapOverlays.length) {
    amapInstance.add(amapOverlays)
    amapInstance.setFitView(amapOverlays)
  }
  const cur = current.value
  if (cur) {
    amapCarMarker = new AMap.Marker({ position: [cur.lng, cur.lat] })
    amapInstance.add(amapCarMarker)
  }
}

onMounted(() => {
  nextTick(() => {
    if (amapKey) tryInitAmap()
    drawSandbox()
    window.addEventListener('resize', drawSandbox)
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', drawSandbox)
  if (sandboxCanvas && sandboxCanvas.parentNode) {
    sandboxCanvas.parentNode.removeChild(sandboxCanvas)
  }
  sandboxCanvas = null
  amapInstance?.destroy?.()
})

watch(
  () => [runs.value, props.waypoints],
  () => {
    pathKey = ''
    if (amapInstance) renderAmapLayers((window as any).AMap)
  },
)
watch(
  () => [props.points, props.waypoints, current.value, props.colorMode, props.followCar],
  () => {
    if (amapReady.value && amapInstance && (window as any).AMap) {
      const cur = current.value
      if (!cur) return amapCarMarker?.hide()
      if (!amapCarMarker) {
        amapCarMarker = new (window as any).AMap.Marker({ position: [cur.lng,cur.lat] })
        amapInstance.add(amapCarMarker)
      }
      if (amapCarMarker) {
        amapCarMarker.show()
        amapCarMarker.setPosition([cur.lng, cur.lat])
        if (props.followCar) amapInstance.setCenter([cur.lng, cur.lat])
      }
    } else {
      nextTick(drawSandbox)
    }
  },
  { deep: false },
)
// #endif
</script>

<style scoped>
.map-container {
  position: relative;
  width: 100%;
  height: clamp(220px, 33vh, 300px);
  border-radius: 24px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #e8eff6;
}

.map-surface {
  width: 100%;
  height: 100%;
  position: relative;
}

/* #ifdef H5 */
.sandbox-surface {
  touch-action: none;
  cursor: grab;
}

.sandbox-surface:active {
  cursor: grabbing;
}

.sandbox-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.zoom-controls {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.zoom-btn {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.14);

  display: flex;
  align-items: center;
  justify-content: center;
  color: #2563b3;
  font-size: 13px;
  font-weight: 600;
}
/* #endif */
</style>
