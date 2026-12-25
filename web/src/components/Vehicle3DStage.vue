<template>
  <view class="showroom">
    <view class="spill above" :style="{ backgroundColor: backdrop.top }" />
    <view class="spill below" :style="{ backgroundColor: backdrop.bottom }" />
    <view class="stage" ref="box">
      <!-- #ifdef MP-WEIXIN -->
      <canvas
        v-if="!error"
        type="webgl"
        id="studio"
        class="surface"
        :disable-scroll="false"
      />
      <view v-if="!error" class="handle" :style="hitArea" @touchstart="touchStart" @touchmove.stop.prevent="touchMove"
        @touchend="touchEnd" @touchcancel="cancelGesture" />
      <!-- #endif -->
      <image v-if="error" class="surface" mode="aspectFit" src="/static/vehicles/fallback.webp" />
    </view>
    <view v-if="(SHOW_STUDIO_SWITCHER || SHOW_VEHICLE_STATE_SWITCHER) && (!error || preview !== 'auto')" class="switcher">
      <text v-if="SHOW_STUDIO_SWITCHER && selected === PREVIEW && backdrop.clock" class="clock">{{ backdrop.clock }}</text>
      <view v-if="menu" class="dismiss" @click.stop="menu = null" />
      <view v-if="SHOW_VEHICLE_STATE_SWITCHER" class="trigger" role="button" aria-label="切换车况预览"
        @click.stop="menu = menu === 'state' ? null : 'state'">
        <view class="disc"><image class="phase-icon" :src="stateIcon" /></view>
      </view>
      <view v-if="SHOW_STUDIO_SWITCHER" class="trigger" role="button" :aria-label="'切换光影，当前' + backdrop.name"
        @click.stop="menu = menu === 'light' ? null : 'light'">
        <view class="disc"><image class="phase-icon" :src="icons[backdrop.hour]" /></view>
      </view>
      <view v-if="menu === 'state'" class="options">
        <view v-for="item in states" :key="item.id" class="option"
          :class="{ selected: preview === item.id }" @click.stop="chooseState(item.id)">
          {{ item.name }}<view v-if="preview === item.id" class="check" />
        </view>
      </view>
      <view v-if="menu === 'light'" class="options">
        <view v-for="item in choices" :key="item.hour" class="option"
          :class="{ selected: selected === item.hour }" @click.stop="choose(item.hour)">
          {{ item.name }}<view v-if="selected === item.hour" class="check" />
        </view>
      </view>
    </view>
    <view v-if="error" class="quiet">车辆模型加载失败</view>
  </view>
</template>
<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, getCurrentInstance, watch } from 'vue'
import type { VehicleStateKind, PaintCode } from '../services/types'
import { studio } from '../studio/scene'
import { PREVIEW, phases, studioBackdrop } from '../studio/daylight'
import { statusIcon, type PreviewState } from '../utils/vehicleAppearance'
const SHOW_VEHICLE_STATE_SWITCHER = true
const states = [
  { id: 'auto', name: '跟随实际车况' }, { id: 'parked', name: '已停放' },
  { id: 'driving', name: '行驶中' }, { id: 'charging', name: '充电中' },
] as const
const emit = defineEmits<{ (e: 'preview', value: PreviewState): void }>()
function chooseState(value: PreviewState) {
  menu.value = null
  if (SHOW_VEHICLE_STATE_SWITCHER) emit('preview', value)
}
const SHOW_STUDIO_SWITCHER = true
const backdrop = ref(studioBackdrop())
const menu = ref<'light' | 'state' | null>(null)
const selected = ref(0)
const choices = [{ hour: 0, name: '跟随时间' }, ...phases, { hour: PREVIEW, name: '全天光影预览' }]
function icon(path: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#604a2c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}
const horizon = 'M2 18h20M5 21h14M6 18a6 6 0 0 1 12 0M2 13l1.5.7M5 8l1.5 1.5M19 8l-1.5 1.5M22 13l-1.5.7'
const icons: Record<number, string> = {
  7: icon(horizon + 'M12 9V2m-3 3 3-3 3 3'),
  10: icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M19 5l-1.4 1.4'),
  17: icon(horizon + 'M12 2v7m-3-3 3 3 3-3'),
  22: icon('M21 14a9 9 0 0 1-11-11 9.2 9.2 0 1 0 11 11Z'),
}
function choose(hour: number) {
  menu.value = null
  selected.value = hour
  engine?.select(hour)
}
const props = defineProps<{ preview: PreviewState; state?: VehicleStateKind | null; paint: PaintCode; visible: boolean }>()
const stateIcon = computed(() => statusIcon(props.state))
const box = ref<any>(),
  error = ref(false)
const instance = getCurrentInstance()
let engine: ReturnType<typeof studio>,
  observer: any,
  resize: any,
  dead = false,
  inView = true
// #ifdef H5
const pointers = new Map<number, PointerEvent>()
// #endif
function show() {
  let active = inView && props.visible
  // #ifdef H5
  active = active && !document.hidden
  // #endif
  if (!active) {
    menu.value = null
    cancelGesture()
  }
  engine?.show(active)
  if (!active && selected.value === PREVIEW) choose(0)
}
function update() {
  engine?.update(props.state, props.paint)
}
watch(() => props.visible, show)
watch(() => props.paint, update)
watch(() => props.state, update)
const hitArea = ref({ top: '22%', bottom: '10%', left: '4%', right: '4%' })
function fitHandle(side: number, top: number, bottom: number) {
  hitArea.value = { top: top+'%', bottom: bottom+'%', left: side+'%', right: side+'%' }
  // #ifdef H5
  if (handle) Object.assign(handle.style, hitArea.value)
  // #endif
}
let handle: HTMLElement
let surface: HTMLCanvasElement
function fail(e: unknown) {
  surface?.remove()
  handle?.remove()
  if (dead) return
  console.warn('3D', e)
  error.value = true
}
function mount(canvas: any, w: number, h: number, dpr: number, maxDpr = 2) {
  if (dead) return
  try {
    engine = studio(canvas, w, h, dpr, maxDpr, phase => {
      if (selected.value === PREVIEW && !phase.clock && phase.hour === 22) selected.value = 22
      backdrop.value = phase
    }, fail, fitHandle)
    if (SHOW_STUDIO_SWITCHER && selected.value) engine.select(selected.value)
    update()
    show()
  } catch (e) {
    fail(e)
  }
}
// #ifdef MP-WEIXIN
declare const wx: {
  getDeviceInfo(): { benchmarkLevel?: number }
  getWindowInfo(): { pixelRatio: number }
}
// #endif
onMounted(() => {
  // #ifdef H5
  const el = box.value.$el || box.value
  const canvas = document.createElement('canvas')
  surface = canvas
  document.addEventListener('visibilitychange', show)
  handle = document.createElement('div')
  handle.style.cssText = 'position:absolute;touch-action:none;cursor:grab;user-select:none'
  Object.assign(handle.style, hitArea.value)
  // Keep uni-app pull-to-refresh out of drags that start over the bodywork.
  handle.addEventListener('touchmove', e => e.stopPropagation(), { passive: true })
  handle.onpointerdown = (e) => {
    handle.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    touchStart({ touches: Array.from(pointers.values()) })
  }
  handle.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, e)
    touchMove({ touches: Array.from(pointers.values()) })
  }
  handle.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    touchEnd({ touches: Array.from(pointers.values()) })
  }
  handle.onpointercancel = () => {
    cancelGesture()
  }
  handle.ondblclick = (e) => e.preventDefault()
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  canvas.addEventListener('webglcontextlost', () => {
    if (!dead) {
      engine?.dispose()
      canvas.remove()
      fail('context lost')
    }
  })
  el.appendChild(canvas)
  el.appendChild(handle)
  requestAnimationFrame(() =>
    mount(canvas, el.clientWidth, el.clientHeight, Math.max(1.5, window.devicePixelRatio)),
  )
  if ('ResizeObserver' in window) {
    resize = new ResizeObserver(() => engine?.resize(el.clientWidth, el.clientHeight))
    resize.observe(el)
  }
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      show()
    })
    observer.observe(el)
  }
  // #endif
  // #ifdef MP-WEIXIN
  const { benchmarkLevel = -1 } = wx.getDeviceInfo()
  const { pixelRatio } = wx.getWindowInfo()
  const maxDpr = benchmarkLevel > 0 && benchmarkLevel < 15 ? 1.35 : benchmarkLevel >= 30 ? 2.35 : 2
  uni
    .createSelectorQuery()
    .in(instance.proxy)
    .select('#studio')
    .fields({ node: true, size: true }, (r: any) => {
      if (!r?.node) return fail('WebGL canvas')
      mount(r.node, r.width, r.height, pixelRatio || 1.6, maxDpr)
    })
    .exec()
  observer = uni.createIntersectionObserver(instance.proxy)
  observer.relativeToViewport().observe('.stage', (e) => {
    inView = e.intersectionRatio > 0
    show()
  })
  // #endif
})
onBeforeUnmount(() => {
  dead = true
  // #ifdef H5
  document.removeEventListener('visibilitychange', show)
  // #endif
  observer?.disconnect()
  resize?.disconnect()
  engine?.dispose()
})
type Touch = { clientX: number; clientY: number }
type Input = { touches: Touch[] }
let x = 0, y = 0, last = 0, startTime = 0, distance = 0
let tapped = 0, tapX = 0, tapY = 0, moved = false, held = false
function span(a: Touch, b: Touch) {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}
function touchStart({ touches }: Input) {
  const [a,b] = touches
  if (!a) return
  x = a.clientX
  y = a.clientY
  last = startTime = Date.now()
  distance = b ? span(a,b) : 0
  moved = !!b || held
  held = true
  engine?.start()
}
function touchMove({ touches }: Input) {
  const [a,b] = touches
  if (!held || !a) return
  const now = Date.now()
  if (b) {
    const next = span(a,b)
    if (distance > 0 && next > 0) engine?.pinch(next/distance)
    distance = next
  } else {
    const dx = a.clientX-x, dy = a.clientY-y
    if (!moved && Math.hypot(dx,dy) < 4) return
    engine?.move(dx,dy,now-last)
  }
  moved = true
  x = a.clientX
  y = a.clientY
  last = now
}
function touchEnd(e: Input) {
  if (!held) return
  if (e.touches.length) return touchStart(e)
  held = false
  const now = Date.now()
  engine?.end(now-last)
  if (moved || now-startTime > 260) {
    tapped = 0
  } else if (now-tapped < 315 && Math.hypot(x-tapX,y-tapY) < 28) {
    tapped = 0
    engine?.reset()
  } else {
    tapped = now
    tapX = x
    tapY = y
  }
}
function cancelGesture() {
  // #ifdef H5
  pointers.clear()
  // #endif
  held = false
  tapped = 0
  engine?.end(100)
}
</script>
<style scoped>
.showroom { position: relative; }
.spill {
  position: absolute; left: 0; right: 0; pointer-events: none;
  transition: background-color .1s linear;
}
.above {
  bottom: 100%; height: 50px;
  background-image: linear-gradient(to top, rgba(246,247,249,0), rgba(246,247,249,.78) 46%, #f6f7f9);
}
.below {
  top: 100%; height: 62px;
  background-image: linear-gradient(to bottom, rgba(246,247,249,0), rgba(246,247,249,.8) 42%, #f6f7f9);
}
.switcher { display: flex; position: absolute; top: 4px; right: 12px; z-index: 2; }
.clock { position: absolute; right: 5px; top: 46px; padding: 4px 9px; color: #604a2c; background: #fffaf0ed; border-radius: 12px; font-size: 12px; pointer-events: none; }
.dismiss { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }
.trigger, .disc { position: relative; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
.trigger { width: 44px; height: 44px; cursor: pointer; }
.disc { width: 34px; height: 34px; background: rgba(255,253,249,.87); box-shadow: 0 2px 10px rgba(36,42,52,.12); }
.phase-icon { width: 20px; height: 20px; }
.options {
  position: absolute; top: 44px; right: 4px; width: 136px; padding: 4px;
  background: rgba(255,254,252,.98); border-radius: 16px; box-shadow: 0 6px 24px rgba(36,42,52,.16);
}
.option {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 12px; height: 37px; font-size: 14px; border-radius: 12px; cursor: pointer;
}
.selected { color: #78572a; background: #f8efde; }
.check { width: 5px; height: 10px; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(45deg); }
.stage { position: relative; height: clamp(244px, 77vw, 480px); width: 100%; }
.surface { width: 100%; height: 100%; display: block; }
.handle { position: absolute; z-index: 1; touch-action: none; }
.quiet { text-align: center; padding: 12px; color: #626b79; background: #f6f7f9; font-size: 13px; }
</style>
