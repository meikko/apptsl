<template>
  <view class="stage-card glass-card" :class="stageThemeClass">
    <!-- Top Bar: State Pill & 4-Angle Switcher -->
    <view class="stage-top-bar">
      <view class="glass-pill" :class="statePillClass">
        <view class="status-dot" :class="dotClass" />
        <text>{{ stateLabel }}</text>
      </view>
      <view class="preset-pills">
        <view
          v-for="(v, idx) in views"
          :key="v.id"
          class="preset-btn"
          :class="{ active: activeIndex === idx }"
          @click="selectView(idx)"
        >
          <text>{{ v.label }}</text>
        </view>
      </view>
    </view>

    <!-- Studio Viewport: Swipe Left/Right to Orbit 4 Studio Angles -->
    <view
      class="studio-viewport"
      @touchstart="onTouchStart"
      @touchmove="onTouchMove"
      @touchend="onTouchEnd"
      @mousedown="onMouseDown"
      @mousemove="onMouseMove"
      @mouseup="onMouseUp"
      @mouseleave="onMouseUp"
    >
      <!-- Ambient Floor Glow (Changes with State & Paint) -->
      <view class="floor-aura" :class="'aura-' + vehicleState" />

      <!-- Driving Neon Speed Streaks -->
      <view v-if="vehicleState === 'driving'" class="speed-streaks">
        <view class="streak s1" />
        <view class="streak s2" />
        <view class="streak s3" />
        <view class="streak s4" />
      </view>

      <!-- Charging Energy Pulse Beam -->
      <view v-if="vehicleState === 'charging'" class="charge-fx">
        <view class="charge-ring r1" />
        <view class="charge-ring r2" />
        <view class="charge-beam" />
      </view>

      <!-- Photorealistic Studio Vehicle Layer with 3D Parallax Tilt -->
      <view class="car-rig" :style="carTransformStyle">
        <image
          :src="currentView.src"
          mode="aspectFit"
          class="car-photo"
          :class="{ 'photo-asleep': vehicleState === 'asleep' || vehicleState === 'offline', 'photo-driving': vehicleState === 'driving' }"
        />
        <!-- Subtle Paint Ambient Tint Overlay when previewing non-black paint -->
        <view v-if="paintTintStyle" class="paint-tint" :style="paintTintStyle" />
      </view>

      <!-- Radial Edge Vignette for Seamless Blending into Obsidian Card -->
      <view class="edge-vignette" />

      <!-- Sentry Mode Pulse Indicator -->
      <view v-if="sentryMode && vehicleState === 'parked'" class="sentry-badge">
        <view class="sentry-eye" />
        <text class="sentry-txt">哨兵警戒</text>
      </view>

      <!-- Top-Down Live 4-Wheel TPMS Floating Overlay -->
      <view v-if="currentView.id === 'top' && tpms" class="tpms-overlay">
        <view class="tpms-float tf-fl">
          <text class="tf-lbl">FL</text>
          <text class="tf-val tabular-num">{{ formatBar(tpms.fl) }}</text>
        </view>
        <view class="tpms-float tf-rl">
          <text class="tf-lbl">RL</text>
          <text class="tf-val tabular-num">{{ formatBar(tpms.rl) }}</text>
        </view>
        <view class="tpms-float tf-fr">
          <text class="tf-lbl">FR</text>
          <text class="tf-val tabular-num">{{ formatBar(tpms.fr) }}</text>
        </view>
        <view class="tpms-float tf-rr">
          <text class="tf-lbl">RR</text>
          <text class="tf-val tabular-num">{{ formatBar(tpms.rr) }}</text>
        </view>
      </view>

      <!-- Swipe Direction Dots -->
      <view class="angle-dots">
        <view
          v-for="(v, idx) in views"
          :key="v.id"
          class="a-dot"
          :class="{ active: activeIndex === idx }"
          @click="selectView(idx)"
        />
      </view>
    </view>

    <!-- Bottom Caption -->
    <view class="stage-bottom-bar">
      <view class="model-caption">
        <text class="model-name">{{ modelLabel }}</text>
        <text class="paint-tag">· {{ paintName }}</text>
      </view>
      <text class="drag-hint">左右滑动切换影棚视角</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { TpmsReading, VehicleStateKind } from '../services/types'

const props = withDefaults(
  defineProps<{
    modelLabel: string
    paintName: string
    paintHex: string
    vehicleState: VehicleStateKind
    stateLabel: string
    speedKmh: number
    sentryMode?: boolean
    tpms?: TpmsReading | null
  }>(),
  {
    sentryMode: false,
    tpms: null,
  },
)

const views = [
  { id: 'hero', label: '前45°', src: '/static/vehicles/model3-hero.jpg' },
  { id: 'side', label: '侧面', src: '/static/vehicles/model3-side.jpg' },
  { id: 'rear', label: '后45°', src: '/static/vehicles/model3-rear.jpg' },
  { id: 'top', label: '俯视', src: '/static/vehicles/model3-top.jpg' },
]

const activeIndex = ref(0)
const dragOffsetX = ref(0)
let isDragging = false
let startX = 0

const currentView = computed(() => views[activeIndex.value] || views[0])

// Auto-highlight rear charging port angle when switching to charging state
watch(
  () => props.vehicleState,
  (next) => {
    if (next === 'charging') {
      activeIndex.value = 2
    } else if (next === 'driving') {
      activeIndex.value = 1
    } else if (next === 'parked') {
      activeIndex.value = 0
    }
  },
)

const stageThemeClass = computed(() => {
  if (props.vehicleState === 'charging') return 'stage-charging'
  if (props.vehicleState === 'driving') return 'stage-driving'
  if (props.vehicleState === 'asleep' || props.vehicleState === 'offline') return 'stage-asleep'
  return 'stage-parked'
})

const statePillClass = computed(() => {
  if (props.vehicleState === 'charging') return 'glass-pill-blue'
  if (props.vehicleState === 'driving') return 'glass-pill-gold'
  return ''
})

const dotClass = computed(() => {
  if (props.vehicleState === 'charging') return 'dot-blue'
  if (props.vehicleState === 'driving') return 'dot-gold'
  if (props.vehicleState === 'asleep') return 'dot-muted'
  if (props.vehicleState === 'offline') return 'dot-red'
  return 'dot-green'
})

const carTransformStyle = computed(() => {
  const clamped = Math.max(-70, Math.min(70, dragOffsetX.value))
  const rotY = (clamped / 70) * 8
  const tx = clamped * 0.28
  return {
    transform: `perspective(800px) translateX(${tx.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg)`,
    transition: isDragging ? 'none' : 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
  }
})

const paintTintStyle = computed(() => {
  if (!props.paintHex || props.paintHex.toLowerCase() === '#11151d') return null
  return {
    background: `radial-gradient(ellipse at 50% 52%, ${props.paintHex}44 0%, transparent 66%)`,
  }
})

function formatBar(val: number | null | undefined): string {
  if (val === null || val === undefined) return '—'
  return `${val.toFixed(2)} bar`
}

function selectView(idx: number) {
  activeIndex.value = (idx + views.length) % views.length
}

function finishSwipe() {
  if (!isDragging) return
  isDragging = false
  if (dragOffsetX.value <= -42) {
    selectView(activeIndex.value + 1)
  } else if (dragOffsetX.value >= 42) {
    selectView(activeIndex.value - 1)
  }
  dragOffsetX.value = 0
}

function onTouchStart(e: any) {
  const t = e.touches?.[0]
  if (!t) return
  isDragging = true
  startX = t.clientX ?? t.pageX ?? 0
  dragOffsetX.value = 0
}

function onTouchMove(e: any) {
  if (!isDragging) return
  const t = e.touches?.[0]
  if (!t) return
  dragOffsetX.value = (t.clientX ?? t.pageX ?? 0) - startX
}

function onTouchEnd() {
  finishSwipe()
}

function onMouseDown(e: MouseEvent) {
  isDragging = true
  startX = e.clientX
  dragOffsetX.value = 0
}

function onMouseMove(e: MouseEvent) {
  if (!isDragging) return
  dragOffsetX.value = e.clientX - startX
}

function onMouseUp() {
  finishSwipe()
}
</script>

<style scoped>
.stage-card {
  position: relative;
  padding: 14px 14px 12px;
  border-radius: 26px;
  background: radial-gradient(ellipse at 50% 42%, rgba(28, 38, 58, 0.36) 0%, #06070a 78%);
}

.stage-charging {
  border-color: rgba(99, 179, 255, 0.38);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(99, 179, 255, 0.25);
}

.stage-driving {
  border-color: rgba(201, 164, 106, 0.38);
}

.stage-asleep {
  border-color: rgba(255, 255, 255, 0.08);
}

.stage-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  position: relative;
  z-index: 6;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.dot-green {
  background: #34d399;
  box-shadow: 0 0 8px #34d399;
}

.dot-blue {
  background: #5caeff;
  box-shadow: 0 0 10px #5caeff;
}

.dot-gold {
  background: #e4c68e;
  box-shadow: 0 0 10px #e4c68e;
}

.dot-muted {
  background: #7c89a1;
}

.dot-red {
  background: #f25f5c;
  box-shadow: 0 0 8px #f25f5c;
}

.preset-pills {
  display: flex;
  gap: 3px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(8, 10, 16, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.preset-btn {
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 11px;
  color: #93a1b8;
}

.preset-btn.active {
  background: linear-gradient(135deg, rgba(201, 164, 106, 0.34), rgba(47, 124, 246, 0.3));
  color: #f6ecd7;
  font-weight: 600;
}

.studio-viewport {
  position: relative;
  width: 100%;
  height: 224px;
  margin: 8px 0 4px;
  border-radius: 20px;
  overflow: hidden;
  background: #06070a;
  user-select: none;
  cursor: grab;
}

.studio-viewport:active {
  cursor: grabbing;
}

.car-rig {
  position: relative;
  width: 100%;
  height: 100%;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.car-photo {
  width: 100%;
  height: 100%;
  display: block;
}

.photo-asleep {
  opacity: 0.56;
  filter: saturate(0.55) brightness(0.75);
}

.photo-driving {
  animation: roadFloat 2.4s ease-in-out infinite;
}

.paint-tint {
  position: absolute;
  inset: 0;
  mix-blend-mode: color;
  pointer-events: none;
}

.edge-vignette {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  box-shadow: inset 0 0 38px 18px #06070a;
}

.floor-aura {
  position: absolute;
  left: 14%;
  right: 14%;
  bottom: 14px;
  height: 36px;
  border-radius: 50%;
  z-index: 1;
  filter: blur(18px);
  pointer-events: none;
}

.aura-parked {
  background: radial-gradient(ellipse, rgba(201, 164, 106, 0.24) 0%, rgba(47, 124, 246, 0.14) 60%, transparent 100%);
}

.aura-charging {
  background: radial-gradient(ellipse, rgba(47, 124, 246, 0.65) 0%, rgba(228, 198, 142, 0.4) 55%, transparent 100%);
  animation: pulseGlow 2.2s ease-in-out infinite;
}

.aura-driving {
  background: radial-gradient(ellipse, rgba(56, 189, 248, 0.45) 0%, rgba(201, 164, 106, 0.25) 60%, transparent 100%);
}

.aura-asleep,
.aura-offline {
  background: radial-gradient(ellipse, rgba(60, 74, 100, 0.16) 0%, transparent 100%);
}

/* Charging Animated FX */
.charge-fx {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
}

.charge-ring {
  position: absolute;
  left: 16%;
  right: 16%;
  bottom: 18px;
  height: 22px;
  border-radius: 50%;
  border: 1.5px solid rgba(99, 179, 255, 0.65);
  animation: chargeRipple 2.4s ease-out infinite;
}

.charge-ring.r2 {
  border-color: rgba(228, 198, 142, 0.55);
  animation-delay: 1.2s;
}

.charge-beam {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: linear-gradient(90deg, transparent 0%, #38bdf8 35%, #e4c68e 65%, transparent 100%);
  animation: beamSweep 1.8s linear infinite;
}

/* Driving Neon Speed Streaks */
.speed-streaks {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  overflow: hidden;
}

.streak {
  position: absolute;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(99, 179, 255, 0.85), rgba(228, 198, 142, 0.7), transparent);
  animation: speedPass 1.1s linear infinite;
}

.s1 {
  bottom: 28px;
  width: 110px;
  animation-duration: 0.9s;
}

.s2 {
  bottom: 42px;
  width: 78px;
  animation-duration: 1.25s;
  animation-delay: 0.35s;
}

.s3 {
  top: 46px;
  width: 68px;
  opacity: 0.55;
  animation-duration: 1.05s;
  animation-delay: 0.6s;
}

.s4 {
  bottom: 18px;
  width: 140px;
  animation-duration: 0.8s;
  animation-delay: 0.2s;
}

/* Sentry Mode Badge */
.sentry-badge {
  position: absolute;
  left: 10px;
  top: 10px;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(18, 12, 16, 0.72);
  border: 1px solid rgba(242, 95, 92, 0.42);
}

.sentry-eye {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f25f5c;
  box-shadow: 0 0 8px #f25f5c;
  animation: pulseGlow 1.6s ease-in-out infinite;
}

.sentry-txt {
  font-size: 10px;
  color: #ffb0ae;
  font-weight: 600;
}

/* Top-Down Floating TPMS Callouts */
.tpms-overlay {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
}

.tpms-float {
  position: absolute;
  padding: 4px 8px;
  border-radius: 10px;
  background: rgba(12, 16, 26, 0.78);
  border: 1px solid rgba(201, 164, 106, 0.38);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.tf-fl {
  left: 16%;
  top: 12px;
}

.tf-rl {
  right: 16%;
  top: 12px;
}

.tf-fr {
  left: 16%;
  bottom: 24px;
}

.tf-rr {
  right: 16%;
  bottom: 24px;
}

.tf-lbl {
  font-size: 9px;
  color: #8cc5ff;
  font-weight: 600;
}

.tf-val {
  font-size: 11px;
  color: #f3dfb8;
  font-weight: 700;
}

/* Angle Dots */
.angle-dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 8px;
  z-index: 5;
  display: flex;
  justify-content: center;
  gap: 6px;
}

.a-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.24);
  transition: all 0.22s ease;
}

.a-dot.active {
  width: 18px;
  background: linear-gradient(90deg, #e4c68e, #38bdf8);
}

.stage-bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
}

.model-caption {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.model-name {
  font-size: 13px;
  font-weight: 600;
  color: #f0f3f8;
}

.paint-tag {
  font-size: 12px;
  color: #d9b87c;
}

.drag-hint {
  font-size: 11px;
  color: #7f8ca3;
}

@keyframes pulseGlow {
  0%,
  100% {
    opacity: 0.65;
  }
  50% {
    opacity: 1;
  }
}

@keyframes chargeRipple {
  0% {
    transform: scale(0.86);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.18);
    opacity: 0;
  }
}

@keyframes beamSweep {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

@keyframes speedPass {
  0% {
    left: 105%;
    opacity: 0;
  }
  20% {
    opacity: 0.9;
  }
  100% {
    left: -40%;
    opacity: 0;
  }
}

@keyframes roadFloat {
  0%,
  100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-2px);
  }
}
</style>
