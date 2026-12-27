<template>
  <view class="chart-wrap">
    <view v-if="hoverInfo && activeIndex < 0" class="chart-tooltip" @click.stop="clearTooltip">
      <text class="tt-x">{{ hoverInfo.label }}</text>
      <text class="close-tooltip" role="button" aria-label="关闭提示">×</text>
      <view class="tt-items">
        <view v-for="item in hoverInfo.items" :key="item.name" class="tt-item">
          <view class="tt-dot" :style="{ background: item.color }" />
          <text class="tt-name">{{ item.name }}</text>
          <text class="tt-val tabular-num">{{ item.value }}</text>
        </view>
      </view>
    </view>

    <view v-if="replayCursor && crosshair" class="replay-line"
      :style="{ left: crosshair.left, height: (height - 46) + 'px' }">
      <view v-for="dot in crosshair.dots" :key="dot.color" class="replay-dot"
        :style="{ top: dot.top, borderColor: dot.color }" />
    </view>
    <!-- #ifdef H5 -->
    <view ref="boxRef" class="canvas-box" :style="{ height: height + 'px' }" />
    <!-- #endif -->

    <!-- #ifdef MP-WEIXIN -->
    <view class="canvas-box" :style="{ height: height + 'px' }">
      <view v-if="canvasFailed" class="retry-chart" @click="initMpCanvas">图表加载失败，点击重试</view>
      <canvas
        :id="canvasId"
        :canvas-id="canvasId"
        type="2d"
        class="chart-canvas"
        @touchstart="onMpTouch"
        @touchmove="onMpTouch"
      />
    </view>
    <!-- #endif -->

    <view v-if="showLegend && series.length > 0" class="chart-legend">
      <view v-for="s in series" :key="s.name" class="legend-item">
        <view class="legend-dot" :style="{ background: s.color }" />
        <text class="legend-text">{{ s.name }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, shallowRef, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

export interface ChartSeries {
  name: string
  type: 'line' | 'bar' | 'scatter'
  color: string
  data: (number | null)[]
  unit?: string
  yAxisIndex?: 0 | 1
  area?: boolean
  dashed?: boolean
  stack?: boolean
  barColors?: string[]
}

const props = withDefaults(
  defineProps<{
    breaks?: number[]
    axis?: number[]
    labels: string[]
    series: ChartSeries[]
    height?: number
    leftUnit?: string
    rightUnit?: string
    activeIndex?: number
    replayCursor?: boolean
    zoomStart?: number // 0..1
    zoomEnd?: number // 0..1
    showLegend?: boolean
  }>(),
  {
    height: 200,
    leftUnit: '',
    rightUnit: '',
    activeIndex: -1,
    zoomStart: 0,
    zoomEnd: 1,
    showLegend: true,
  },
)

const emit = defineEmits<{
  (e: 'selectIndex', index: number): void
}>()

const canvasId = `tc-${Math.random().toString(36).slice(2, 9)}`
// #ifdef H5
const boxRef = ref<any>(null)
let h5CanvasEl: HTMLCanvasElement | null = null
// #endif
const hoverIndex = ref(-1)
let disposed = false
// #ifdef H5
let dragging = false
// #endif
const hoverInfo = ref<{
  label: string
  items: Array<{ name: string; color: string; value: string }>
} | null>(null)

// #ifdef H5
function getBoxEl(): HTMLElement | null {
  const raw = boxRef.value
  if (!raw) return null
  return (raw.$el || raw) as HTMLElement
}

// #endif
// #ifdef MP-WEIXIN
let mpCanvasNode: any = null
let mpCtx: any = null
let mpWidth = 320
let mpHeight = 200
let mpRectLeft = 0
// #endif

const PAD = { top: 20, right: 42, bottom: 26, left: 44 }

function getVisibleSlice() {
  const n = props.labels.length
  if (n <= 1) return { start: 0, end: 0 }
  const start = Math.max(0, Math.min(n - 2, Math.floor(props.zoomStart * (n - 1))))
  const end = Math.max(start + 1, Math.min(n - 1, Math.ceil(props.zoomEnd * (n - 1))))
  return { start, end }
}

function computeAxisBounds(axisIdx: 0 | 1, start: number, end: number) {
  let min = Infinity
  let max = -Infinity
  const relevant = props.series.filter((s) => (s.yAxisIndex || 0) === axisIdx)
  if (relevant.length === 0) return { min: 0, max: 100 }

  const stackedBars = relevant.filter((s) => s.type === 'bar' && s.stack)
  if (stackedBars.length > 0) {
    min = 0
    for (let i = start; i <= end; i++) {
      let sum = 0
      for (const s of stackedBars) sum += s.data[i] || 0
      if (sum > max) max = sum
    }
  }

  for (const s of relevant) {
    if (s.type === 'bar' && s.stack) continue
    for (let i = start; i <= end; i++) {
      const v = s.data[i]
      if (v === undefined || v === null || Number.isNaN(v)) continue
      if (v < min) min = v
      if (v > max) max = v
    }
    if (s.type === 'bar' && min > 0) min = 0
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 100 }
  if (min === max) {
    min = Math.max(0, min - 10)
    max = max + 10
  }
  const pad = (max - min) * 0.12
  return {
    min: min >= 0 ? Math.max(0, min - pad * 0.5) : min - pad,
    max: max + pad,
  }
}

// Keep replay curves static while the cursor moves over the original timeline.
const layout = shallowRef<(i: number) => { left: string; dots: { top: string; color: string }[] }>()
const crosshair = computed(() => props.replayCursor && props.activeIndex >= 0
  ? layout.value?.(props.activeIndex) : null)

function drawOnContext(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.clearRect(0, 0, width, height)
  const n = props.labels.length
  if (n === 0 || props.series.length === 0) return

  const hasRightAxis = props.series.some((s) => s.yAxisIndex === 1)
  const padL = PAD.left
  const padR = hasRightAxis ? PAD.right : 16
  const padT = PAD.top
  const padB = PAD.bottom
  const plotW = Math.max(10, width - padL - padR)
  const plotH = Math.max(10, height - padT - padB)

  const { start, end } = getVisibleSlice()
  const count = Math.max(1, end - start)
  const b0 = computeAxisBounds(0, start, end)
  const b1 = hasRightAxis ? computeAxisBounds(1, start, end) : { min: 0, max: 100 }

  const isBarMode = props.series.every((s) => s.type === 'bar')
  const xAt = (idx: number) => {
    if (isBarMode) {
      const slot = plotW / (end - start + 1)
      return padL + (idx - start + 0.5) * slot
    }
    if (props.axis && props.axis[end] > props.axis[start])
      return (
        padL + (plotW * (props.axis[idx] - props.axis[start])) / (props.axis[end] - props.axis[start])
      )
    return padL + ((idx - start) / count) * plotW
  }
  const yAt = (val: number, axisIdx: 0 | 1) => {
    const b = axisIdx === 1 ? b1 : b0
    const ratio = (val - b.min) / Math.max(1e-6, b.max - b.min)
    return padT + plotH * (1 - ratio)
  }

  // Horizontal grid lines & Y axis labels
  ctx.font = '11px -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", system-ui, sans-serif'
  const gridRows = 4
  for (let r = 0; r <= gridRows; r++) {
    const y = padT + (plotH * r) / gridRows
    ctx.strokeStyle = 'rgba(65,90,124,0.11)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(padL, y)
    ctx.lineTo(padL + plotW, y)
    ctx.stroke()

    const val0 = b0.max - ((b0.max - b0.min) * r) / gridRows
    ctx.fillStyle = '#687381'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      Math.abs(val0) >= 100 ? String(Math.round(val0)) : val0.toFixed(val0 % 1 === 0 ? 0 : 1),
      padL - 6,
      y,
    )

    if (hasRightAxis) {
      const val1 = b1.max - ((b1.max - b1.min) * r) / gridRows
      ctx.fillStyle = '#886330'
      ctx.textAlign = 'left'
      ctx.fillText(
        Math.abs(val1) >= 100 ? String(Math.round(val1)) : val1.toFixed(0),
        padL + plotW + 6,
        y,
      )
    }
  }

  // Units at top corners
  if (props.leftUnit) {
    ctx.fillStyle = '#616c78'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(props.leftUnit, 4, 2)
  }
  if (hasRightAxis && props.rightUnit) {
    ctx.fillStyle = '#89652f'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'top'
    ctx.fillText(props.rightUnit, width - 4, 2)
  }

  // X axis labels
  const maxXLabels = Math.min(
    props.labels.some((x) => x.length > 5) ? 3 : width < 340 ? 4 : 6,
    end - start + 1,
  )
  ctx.fillStyle = '#687381'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  let previousX = -Infinity
  const spacing = props.labels.some((label) => label.length > 5) ? 60 : 36
  for (let k = 0; k < maxXLabels; k++) {
    const idx = isBarMode
      ? Math.round(start + (k * (end - start)) / Math.max(1, maxXLabels - 1))
      : Math.round(start + (k * count) / Math.max(1, maxXLabels - 1))
    const label = props.labels[idx] || ''
    const x = xAt(idx)
    if (x - previousX < spacing || (idx !== end && xAt(end) - x < spacing)) continue
    ctx.fillText(label, x, padT + plotH + 7)
    previousX = x
  }

  // Draw stacked bars first
  const stackedBars = props.series.filter((s) => s.type === 'bar' && s.stack)
  if (stackedBars.length > 0) {
    const slotW = plotW / (end - start + 1)
    const barW = Math.max(6, Math.min(28, slotW * 0.54))
    for (let i = start; i <= end; i++) {
      let baseVal = 0
      const cx = xAt(i)
      for (const s of stackedBars) {
        const v = s.data[i]
        if (!Number.isFinite(v) || v === 0) continue
        const yTop = yAt(baseVal + v, s.yAxisIndex || 0)
        const yBot = yAt(baseVal, s.yAxisIndex || 0)
        const h = Math.max(1, yBot - yTop)
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.rect(cx - barW / 2, yTop, barW, h)
        ctx.fill()
        baseVal += v
      }
    }
  }

  // Draw unstacked bars
  const plainBars = props.series.filter((s) => s.type === 'bar' && !s.stack)
  if (plainBars.length > 0) {
    const slotW = plotW / (end - start + 1)
    const groupW = Math.min(34, slotW * 0.62)
    const singleW = Math.max(6, groupW / plainBars.length - 2)
    for (let bi = 0; bi < plainBars.length; bi++) {
      const s = plainBars[bi]
      const axisIdx = s.yAxisIndex || 0
      for (let i = start; i <= end; i++) {
        const v = s.data[i]
        if (!Number.isFinite(v) || v === 0) continue
        const cx = xAt(i) - groupW / 2 + bi * (singleW + 2) + singleW / 2
        const yTop = yAt(v, axisIdx)
        const yBot = yAt(b0.min, axisIdx)
        const color = s.barColors?.[i] || s.color
        const grad = ctx.createLinearGradient(0, yTop, 0, yBot)
        grad.addColorStop(0, color)
        grad.addColorStop(1, color === '#ad813d' ? '#dfc494' : '#d9e6f5')
        ctx.fillStyle = grad
        ctx.beginPath()
        const l = cx - singleW / 2, r = l + singleW
        const radius = Math.max(0, Math.min(5, singleW / 2, yBot - yTop))
        ctx.moveTo(l, yBot)
        ctx.lineTo(l, yTop + radius)
        ctx.quadraticCurveTo(l, yTop, l + radius, yTop)
        ctx.lineTo(r - radius, yTop)
        ctx.quadraticCurveTo(r, yTop, r, yTop + radius)
        ctx.lineTo(r, yBot)
        ctx.fill()
      }
    }
  }

  // Draw lines & scatter series
  for (const s of props.series) {
    if (s.type === 'bar') continue
    const axisIdx = s.yAxisIndex || 0

    if (s.type === 'scatter') {
      for (let i = start; i <= end; i++) {
        const v = s.data[i]
        if (v === undefined || v === null) continue
        const x = xAt(i)
        const y = yAt(v, axisIdx)
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.arc(x, y, 4.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'
        ctx.lineWidth = 1.2
        ctx.stroke()
      }
      continue
    }

    // Line stroke
    ctx.save()
    ctx.strokeStyle = s.color
    ctx.lineWidth = 2.1
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    if (s.dashed) ctx.setLineDash([4, 4])
    ctx.beginPath()
    for (let i = start; i <= end; i++) {
      const x = xAt(i)
      if (!Number.isFinite(s.data[i])) continue
      const y = yAt(s.data[i], axisIdx)
      if (i === start || !Number.isFinite(s.data[i - 1]) || props.breaks?.includes(i)) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.restore()
  }

  if (props.replayCursor) {
    layout.value = i => ({
      left: xAt(i) + 'px',
      dots: props.series.filter(s => Number.isFinite(s.data[i])).map(s => ({
        top: (yAt(s.data[i],s.yAxisIndex || 0)-padT) + 'px', color: s.color,
      })),
    })
    return
  }
  // Active / Hover crosshair
  const focusIdx =
    hoverIndex.value >= start && hoverIndex.value <= end
      ? hoverIndex.value
      : props.activeIndex >= start && props.activeIndex <= end
        ? props.activeIndex
        : -1

  if (focusIdx >= 0) {
    const cx = xAt(focusIdx)
    ctx.save()
    ctx.strokeStyle = 'rgba(228, 198, 142, 0.72)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(cx, padT)
    ctx.lineTo(cx, padT + plotH)
    ctx.stroke()
    ctx.restore()

    for (const s of props.series) {
      if (s.type === 'bar' && s.stack) continue
      const v = s.data[focusIdx]
      if (v === undefined || v === null) continue
      const cy = yAt(v, s.yAxisIndex || 0)
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = s.color
      ctx.lineWidth = 2.2
      ctx.stroke()
    }
  }
}

function updateHoverTooltip(idx: number) {
  if (idx < 0 || idx >= props.labels.length) {
    hoverInfo.value = null
    return
  }
  hoverInfo.value = {
    label: props.labels[idx],
    items: props.series.map((s) => ({
      name: s.name,
      color: s.color,
      value: Number.isFinite(s.data[idx]) ? String(s.data[idx]) + (s.unit || '') : '—',
    })),
  }
}

function clearTooltip() {
  hoverInfo.value = null
  hoverIndex.value = -1
  redraw()
}

function pickIndexFromX(localX: number, totalWidth: number) {
  if (!props.labels.length || !Number.isFinite(localX)) return
  const hasRightAxis = props.series.some((s) => s.yAxisIndex === 1)
  const padL = PAD.left
  const padR = hasRightAxis ? PAD.right : 16
  const plotW = Math.max(10, totalWidth - padL - padR)
  const { start, end } = getVisibleSlice()
  const ratio = Math.max(0, Math.min(1, (localX - padL) / plotW))
  let idx = Math.round(start + ratio * (end - start))
  if (props.series.every((s) => s.type === 'bar'))
    idx = Math.min(end, start + Math.floor(ratio * (end - start + 1)))
  if (props.axis && props.axis[end] > props.axis[start]) {
    const v = props.axis[start] + ratio * (props.axis[end] - props.axis[start])
    if (props.replayCursor) {
      let lo = start, hi = end
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (props.axis[mid] < v) lo = mid + 1
        else hi = mid
      }
      idx = lo > start && v - props.axis[lo-1] < props.axis[lo] - v ? lo-1 : lo
    } else {
      idx = start
      for (let i = start + 1; i <= end; i++)
        if (Math.abs(props.axis[i] - v) < Math.abs(props.axis[idx] - v)) idx = i
    }
  }
  hoverIndex.value = idx
  if (props.activeIndex < 0) updateHoverTooltip(idx)
  emit('selectIndex', idx)
  if (!props.replayCursor) redraw()
}

function redraw() {
  if (disposed) return
  // #ifdef H5
  const box = getBoxEl()
  if (!box) return
  if (!h5CanvasEl) {
    h5CanvasEl = document.createElement('canvas')
    h5CanvasEl.style.width = '100%'
    h5CanvasEl.style.height = '100%'
    h5CanvasEl.style.display = 'block'
    h5CanvasEl.onpointerdown = onH5Touch
    h5CanvasEl.onpointermove = onH5Move
    h5CanvasEl.onpointerup = h5CanvasEl.onpointercancel = onH5Up
    box.appendChild(h5CanvasEl)
  }
  const canvas = h5CanvasEl
  const rect = box.getBoundingClientRect()
  const w = Math.max(120, rect.width || 320)
  const h = props.height
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.save()
  ctx.scale(dpr, dpr)
  drawOnContext(ctx, w, h)
  ctx.restore()
  // #endif

  // #ifdef MP-WEIXIN
  if (mpCtx && mpCanvasNode) {
    drawOnContext(mpCtx, mpWidth, mpHeight)
  }
  // #endif
}

// #ifdef H5
function onH5Touch(e: PointerEvent) {
  h5CanvasEl?.setPointerCapture(e.pointerId)
  dragging = true
  const rect = getBoxEl()?.getBoundingClientRect()
  if (!rect) return
  pickIndexFromX(e.clientX - rect.left, rect.width)
}

function onH5Move(e: PointerEvent) {
  if (!dragging) return
  const rect = getBoxEl()?.getBoundingClientRect()
  if (!rect) return
  pickIndexFromX(e.clientX - rect.left, rect.width)
}

function onH5Up() {
  dragging = false
}
// #endif

// #ifdef MP-WEIXIN
declare const wx: { getWindowInfo(): { pixelRatio: number } }
import { queryCanvas } from '../utils/canvasNode'
const inst = getCurrentInstance()
const canvasFailed = ref(false)
let cancelQuery: (() => void) | undefined
function initMpCanvas() {
  cancelQuery?.()
  canvasFailed.value = false
  cancelQuery = queryCanvas(inst?.proxy, '#' + canvasId, info => {
    mpCanvasNode = info.node
    mpWidth = info.width
    mpHeight = info.height
    mpRectLeft = info.left || 0
    const dpr = wx.getWindowInfo().pixelRatio || 2
    mpCanvasNode.width = Math.round(mpWidth * dpr)
    mpCanvasNode.height = Math.round(mpHeight * dpr)
    try { mpCtx = mpCanvasNode.getContext('2d') } catch { mpCtx = null }
    if (!mpCtx) { canvasFailed.value = true; return }
    mpCtx.scale(dpr, dpr)
    redraw()
  }, () => { canvasFailed.value = true })
}

function onMpTouch(e: any) {
  const touch = e.touches?.[0]
  if (!touch || !mpCtx) return
  pickIndexFromX(touch.clientX != null ? touch.clientX - mpRectLeft : touch.x, mpWidth)
}
// #endif

onMounted(() => {
  nextTick(() => {
    if (disposed) return
    // #ifdef H5
    redraw()
    window.addEventListener('resize', redraw)
    // #endif
    // #ifdef MP-WEIXIN
    initMpCanvas()
    // #endif
  })
})

onBeforeUnmount(() => {
  disposed = true
  // #ifdef MP-WEIXIN
  cancelQuery?.()
  mpCtx = mpCanvasNode = null
  // #endif
  // #ifdef H5
  window.removeEventListener('resize', redraw)
  if (h5CanvasEl && h5CanvasEl.parentNode) {
    h5CanvasEl.parentNode.removeChild(h5CanvasEl)
  }
  h5CanvasEl = null
  // #endif
})

watch(
  () => [props.labels, props.axis, props.series, props.replayCursor ? null : props.activeIndex, props.zoomStart, props.zoomEnd],
  () => {
    if (props.activeIndex < 0) {
      hoverIndex.value = -1
      hoverInfo.value = null
    }
    if (props.activeIndex >= 0) hoverIndex.value = props.activeIndex
    nextTick(redraw)
  },
  { deep: false },
)
</script>

<style scoped>
.replay-line { position: absolute; z-index: 2; top: 36px; margin-left: 10px; border-left: 1px dashed #bc924e; pointer-events: none; }
.replay-dot { position: absolute; left: -1px; transform: translate(-50%,-50%); width: 8px; height: 8px; border: 2px solid; background: white; border-radius: 50%; }
.chart-wrap {
  background: white;
  padding: 16px 10px;
  margin: 12px 0;
  border-radius: 20px;
  box-sizing: border-box;
  box-shadow: 0 3px 15px rgba(40,58,80,.045);
  width: 100%;
  position: relative;
}

.close-tooltip { margin-left: auto; font-size: 18px; padding: 4px 8px; }
.retry-chart { position: absolute; inset: 0; z-index: 3; display: flex; align-items: center; justify-content: center; font-size: 14px; }
.chart-tooltip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 10px;
  margin-bottom: 6px;
  border-radius: 12px;
  background: #f8f4ec;
  border: 1px solid rgba(201, 164, 106, 0.28);
  font-size: 12px;
}

.tt-x {
  color: #835c27;
  font-weight: 600;
}

.tt-items {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.tt-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.tt-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.tt-name {
  color: #626b79;
}

.tt-val {
  color: #1a1d22;
  font-weight: 600;
}

.canvas-box {
  width: 100%;
  position: relative;
  touch-action: pan-y;
}

.chart-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 5px;
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 3px;
}

.legend-text {
  font-size: 12px;
  color: #626b79;
}
</style>
