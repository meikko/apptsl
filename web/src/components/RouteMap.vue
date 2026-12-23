<template>
  <view class="map-container">
    <!-- #ifdef H5 -->
    <view v-if="amapReady" ref="amapEl" class="map-surface" />
    <view
      v-else
      ref="sandboxBox"
      class="map-surface sandbox-surface"
      @pointerdown="onPanStart"
      @pointermove="onPanMove"
      @pointerup="onPanEnd"
      @pointerleave="onPanEnd"
    >
      <view class="sandbox-badge">
        <text>{{ amapKeyConfigured ? '高德地图加载中…' : '暗黑矢量沙箱 · 预留高德 Key' }}</text>
      </view>
      <view class="zoom-controls">
        <view class="zoom-btn" @click.stop="zoomBy(1.25)"><text>+</text></view>
        <view class="zoom-btn" @click.stop="zoomBy(0.8)"><text>−</text></view>
        <view class="zoom-btn" @click.stop="resetView"><text>⌖</text></view>
      </view>
    </view>
    <!-- #endif -->

    <!-- #ifdef MP-WEIXIN -->
    <map
      id="apptsl-route-map"
      class="map-surface"
      :latitude="mpCenter.lat"
      :longitude="mpCenter.lng"
      :scale="10"
      :polyline="mpPolylines"
      :markers="mpMarkers"
      :include-points="mpIncludePoints"
      :enable-3D="true"
      :show-compass="true"
      @markertap="onMpMarkerTap"
    />
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getTrackColor, type MergedTrackPoint, type MergedWaypoint, type TrackColorMode } from '../utils/routeMerge'

const props = withDefaults(
  defineProps<{
    points: MergedTrackPoint[]
    waypoints: MergedWaypoint[]
    currentIndex: number
    colorMode: TrackColorMode
    followCar: boolean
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

const amapKey = (import.meta.env.VITE_AMAP_KEY as string | undefined) || ''
const amapSecurity = (import.meta.env.VITE_AMAP_SECURITY_CODE as string | undefined) || ''
const amapKeyConfigured = computed(() => Boolean(amapKey))
const amapReady = ref(false)

// ---- MP-WEIXIN computed layers ----
const mpCenter = computed(() => {
  const cur = props.points[props.currentIndex] || props.points[0]
  return cur ? { lat: cur.lat, lng: cur.lng } : { lat: 30.8, lng: 121.0 }
})

const mpIncludePoints = computed(() => {
  const step = Math.max(1, Math.floor(props.points.length / 40))
  return props.points.filter((_, i) => i % step === 0).map((p) => ({ latitude: p.lat, longitude: p.lng }))
})

const mpPolylines = computed(() => {
  const pts = props.points
  if (pts.length < 2) return []
  const breakSet = new Set(props.segmentBreaks)
  const lines: any[] = []
  let curColor = getTrackColor(pts[0], props.colorMode)
  let bucket = [{ latitude: pts[0].lat, longitude: pts[0].lng }]

  for (let i = 1; i < pts.length; i++) {
    if (breakSet.has(i)) {
      if (bucket.length >= 2) {
        lines.push({ points: bucket, color: curColor, width: 5, arrowLine: true })
      }
      curColor = getTrackColor(pts[i], props.colorMode)
      bucket = [{ latitude: pts[i].lat, longitude: pts[i].lng }]
      continue
    }
    const nextColor = getTrackColor(pts[i], props.colorMode)
    bucket.push({ latitude: pts[i].lat, longitude: pts[i].lng })
    if (nextColor !== curColor && bucket.length >= 2) {
      lines.push({ points: bucket, color: curColor, width: 5 })
      curColor = nextColor
      bucket = [{ latitude: pts[i].lat, longitude: pts[i].lng }]
    }
  }
  if (bucket.length >= 2) {
    lines.push({ points: bucket, color: curColor, width: 5 })
  }
  return lines
})

const mpMarkers = computed(() => {
  const markers: any[] = props.waypoints.map((wp, idx) => ({
    id: idx + 1,
    latitude: wp.lat,
    longitude: wp.lng,
    title: wp.title,
    callout: {
      content: `${wp.kind === 'charge_stop' ? '⚡ ' : ''}${wp.title}`,
      color: '#f4f6fa',
      bgColor: '#121826',
      borderRadius: 10,
      padding: 6,
      display: wp.kind === 'charge_stop' ? 'ALWAYS' : 'BYCLICK',
    },
  }))
  const cur = props.points[props.currentIndex]
  if (cur) {
    markers.push({
      id: 999,
      latitude: cur.lat,
      longitude: cur.lng,
      rotate: cur.heading,
      title: `${cur.speedKmh} km/h`,
    })
  }
  return markers
})

function onMpMarkerTap(e: any) {
  const id = Number(e?.detail?.markerId || 0)
  const wp = props.waypoints[id - 1]
  if (wp) emit('waypointClick', wp)
}

// ---- H5 Sandbox & AMap JS API 2.0 ----
// #ifdef H5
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

const CITY_LANDMARKS = [
  { name: '上海', lat: 31.2304, lng: 121.4737 },
  { name: '嘉兴', lat: 30.7468, lng: 120.7555 },
  { name: '杭州', lat: 30.2741, lng: 120.1551 },
  { name: '绍兴', lat: 30.0303, lng: 120.5802 },
  { name: '宁波', lat: 29.8683, lng: 121.544 },
  { name: '张江', lat: 31.2035, lng: 121.6022 },
  { name: '陆家嘴', lat: 31.2397, lng: 121.4998 },
]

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

function projectPoint(lat: number, lng: number, w: number, h: number) {
  const b = getBounds()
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
  if (props.followCar && props.points[props.currentIndex]) {
    anchorLat = props.points[props.currentIndex].lat
    anchorLng = props.points[props.currentIndex].lng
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
  host.insertBefore(c, host.firstChild)
  sandboxCanvas = c
  return c
}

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
  bg.addColorStop(0, '#0f1624')
  bg.addColorStop(0.65, '#090d16')
  bg.addColorStop(1, '#06080d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle latitude/longitude radar grid
  ctx.strokeStyle = 'rgba(130, 165, 220, 0.06)'
  ctx.lineWidth = 1
  const gridGap = 36
  for (let gx = (panX % gridGap); gx < w; gx += gridGap) {
    ctx.beginPath()
    ctx.moveTo(gx, 0)
    ctx.lineTo(gx, h)
    ctx.stroke()
  }
  for (let gy = (panY % gridGap); gy < h; gy += gridGap) {
    ctx.beginPath()
    ctx.moveTo(0, gy)
    ctx.lineTo(w, gy)
    ctx.stroke()
  }

  // Subtle city labels in viewport
  ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  for (const city of CITY_LANDMARKS) {
    const pos = projectPoint(city.lat, city.lng, w, h)
    if (pos.x < 20 || pos.x > w - 20 || pos.y < 20 || pos.y > h - 20) continue
    ctx.fillStyle = 'rgba(201, 164, 106, 0.22)'
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, 2.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(160, 178, 204, 0.45)'
    ctx.fillText(city.name, pos.x, pos.y - 8)
  }

  const pts = props.points
  const breakSet = new Set(props.segmentBreaks)

  // 1. Unplayed faint base track (full route overview)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let i = 1; i < pts.length; i++) {
    const a = projectPoint(pts[i - 1].lat, pts[i - 1].lng, w, h)
    const b = projectPoint(pts[i].lat, pts[i].lng, w, h)
    if (breakSet.has(i)) {
      ctx.save()
      ctx.strokeStyle = 'rgba(201, 164, 106, 0.42)'
      ctx.lineWidth = 1.6
      ctx.setLineDash([4, 5])
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
      ctx.restore()
      continue
    }
    const color = getTrackColor(pts[i], props.colorMode)
    const isPlayed = i <= props.currentIndex
    if (isPlayed) {
      // Outer neon glow
      ctx.strokeStyle = color + '44'
      ctx.lineWidth = 9
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()

      // Core bright stroke
      ctx.strokeStyle = color
      ctx.lineWidth = 3.6
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    } else {
      ctx.strokeStyle = color + '45'
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }
  }

  // 2. Waypoints (Start / End / Glowing Gold Supercharger Stops)
  for (const wp of props.waypoints) {
    const pos = projectPoint(wp.lat, wp.lng, w, h)
    if (wp.kind === 'charge_stop') {
      ctx.fillStyle = 'rgba(201, 164, 106, 0.25)'
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 14, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#d9b87c'
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#090b10'
      ctx.font = 'bold 10px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('⚡', pos.x, pos.y + 0.5)

      // Label tag
      ctx.font = '10px -apple-system, sans-serif'
      ctx.fillStyle = '#e8cf9b'
      ctx.fillText(wp.title.split('·')[0].trim(), pos.x, pos.y - 19)
    } else {
      const col = wp.kind === 'start' ? '#34d399' : '#63b3ff'
      ctx.fillStyle = col + '35'
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#dfe7f5'
      ctx.font = '10px -apple-system, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillText(wp.kind === 'start' ? '起' : '终', pos.x, pos.y - 11)
    }
  }

  // 3. Animated directional Tesla cursor
  const cur = pts[props.currentIndex]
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

function onPanStart(e: PointerEvent) {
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
  if (isPanning && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) < 4) {
    // Check click on charge waypoint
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
      mapStyle: 'amap://styles/darkblue',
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
  const pts = props.points
  const breakSet = new Set(props.segmentBreaks)
  for (let i = 1; i < pts.length; i++) {
    if (breakSet.has(i)) continue
    const line = new AMap.Polyline({
      path: [
        [pts[i - 1].lng, pts[i - 1].lat],
        [pts[i].lng, pts[i].lat],
      ],
      strokeColor: getTrackColor(pts[i], props.colorMode),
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
  amapInstance.add(amapOverlays)
  amapInstance.setFitView(amapOverlays)
  const cur = pts[props.currentIndex]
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
  () => [props.points, props.waypoints, props.currentIndex, props.colorMode, props.followCar],
  () => {
    if (amapReady.value && amapInstance && (window as any).AMap) {
      const cur = props.points[props.currentIndex]
      if (cur && amapCarMarker) {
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
  height: 320px;
  border-radius: 24px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #080b13;
}

.map-surface {
  width: 100%;
  height: 100%;
  position: relative;
}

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

.sandbox-badge {
  position: absolute;
  left: 12px;
  bottom: 12px;
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(10, 14, 22, 0.72);
  border: 1px solid rgba(201, 164, 106, 0.3);
  backdrop-filter: blur(12px);
  font-size: 11px;
  color: #dcc08c;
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
  width: 32px;
  height: 32px;
  border-radius: 12px;
  background: rgba(14, 19, 30, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(12px);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #eef3fb;
  font-size: 16px;
  font-weight: 600;
}
</style>
