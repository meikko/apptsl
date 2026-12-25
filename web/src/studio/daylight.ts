import * as T from 'three'
import { landscape } from './landscape'

export const PREVIEW = -1
export const phases = [
  { hour: 7, name: '晨曦金', sample: 7 + 40/60 },
  { hour: 10, name: '暖金日光', sample: 12.5 },
  { hour: 17, name: '落日暖金', sample: 18 + 40/60 },
  { hour: 22, name: '月光星夜', sample: 23 },
]

function localHour(date: Date) {
  return date.getHours() + date.getMinutes()/60 + date.getSeconds()/3600
}
function phaseAt(h: number) {
  return phases[h < 7 || h >= 22 ? 3 : h < 10 ? 0 : h < 17 ? 1 : 2]
}

// Screen offsets are fractions of the viewport height above the optical horizon.
// The key stays above the car even when the last direct sunlight has faded.
function frame(hour: number, zenith: number, haze: number, floorTint: number,
  sun: number, sky: number, x: number, altitude: number, elevation: number,
  key: number, shade: number, night = 0, moon = 0) {
  return { hour, zenith: new T.Color(zenith), haze: new T.Color(haze),
    floorTint: new T.Color(floorTint), sun: new T.Color(sun), sky: new T.Color(sky),
    x, altitude, elevation, key, shade, night, moon }
}
const frames = [
  // hour   sky top   horizon   ground    direct    fill     x     height  key Y  power  cool
  frame(7,    0xaac4df, 0xffecd1, 0xdbe4ed, 0xffce94, 0xc7ddff, -.29, .050, 3.5, 2.0, 1),
  frame(8.5,  0xbcd5ee, 0xfff3df, 0xe3eaf0, 0xffdaa6, 0xd3e5ff, -.23, .135, 4.4, 2.2, .87),
  frame(10,   0xc8def0, 0xfff4df, 0xeae7e3, 0xffe2b6, 0xe2edff, -.16, .35,  6.3, 2.35,.6),
  frame(12.5, 0xc6def3, 0xfff7e9, 0xeeeae5, 0xffe6bf, 0xe7efff,  .02, .56,  9.2, 2.45,.5),
  frame(14.5, 0xd1dfeb, 0xfff2da, 0xede8df, 0xffdfaf, 0xe2ebff,  .09, .46,  8.1, 2.4, .43),
  frame(17,   0xeddccb, 0xffe5bf, 0xebddcb, 0xffcb8e, 0xcbdfff,  .14, .145, 3.7, 2.3, .16),
  frame(18.5, 0xe4caba, 0xffd59f, 0xe6d6c2, 0xffc081, 0xb5d3ff,  .17, .08,  2.4, 2.2, 0),
  frame(20,   0x899ac0, 0xffce9e, 0xb6b1af, 0xffb876, 0xaacaff,  .22,-.04,  2.9, 1.7, .23,.18),
  frame(21,   0x455879, 0xa79da2, 0x697789, 0xffdfc1, 0x9ebfff,  .15,-.08,  3.2, 1.4, .66,.61,.08),
  frame(22,   0x101b31, 0x394961, 0x263040, 0xc8dfff, 0xc7e0ff, -.24,-.08,  4.1, 1.5, .91,1,1),
]
type Light = typeof frames[number]
const colors = ['zenith','haze','floorTint','sun','sky'] as const
const scalars = ['x','altitude','elevation','key','shade','night','moon'] as const
function blend(out: Light, a: Light, b: Light, t: number) {
  for (const k of colors) out[k].copy(a[k]).lerp(b[k],t)
  for (const k of scalars) out[k] = a[k] + (b[k]-a[k])*t
}
function sample(h: number, out: Light) {
  if (h < 7 || h >= 22) h = 22
  let i = 1
  while (frames[i].hour < h) i++
  const a = frames[i-1], b = frames[i]
  const t = (h-a.hour)/(b.hour-a.hour)
  blend(out,a,b,t*t*(3-2*t))
  return out
}
function fresh(h: number) {
  return sample(h,frame(0,0,0,0,0,0,0,0,0,0,0))
}

const pearl = new T.Color(0xf6f7f9)
function edges(s: Light, upper: T.Color, lower: T.Color) {
  upper.copy(s.zenith).lerp(pearl,.46-.21*s.night).convertLinearToSRGB()
  lower.copy(s.floorTint).lerp(pearl,.28).convertLinearToSRGB()
}
function css(c: T.Color) {
  return '#' + c.getHexString(T.LinearSRGBColorSpace)
}
export function studioBackdrop() {
  const h = localHour(new Date())
  const top = new T.Color(), bottom = new T.Color()
  edges(fresh(h),top,bottom)
  return { ...phaseAt(h), top: css(top), bottom: css(bottom), clock: '' }
}
export type StudioPhase = ReturnType<typeof studioBackdrop>

export function daylight(scene: T.Scene, rich: boolean, queue: () => void,
  onPhase: (phase: StudioPhase) => void) {
  let h = localHour(new Date())
  if (phaseAt(h).hour === 22) h = 22
  const current = fresh(h), target = fresh(h), from = fresh(h)
  const upper = new T.Color(), lower = new T.Color()
  const night = { value: current.night }, shade = { value: current.shade }
  const bufferHeight = { value: 1 }
  const sky = landscape(scene, current, upper, lower, night, shade, bufferHeight)
  const key = new T.DirectionalLight()
  const rim = new T.DirectionalLight(0xffffff,1.5)
  const softbox = new T.DirectionalLight(0xfffaff,1)
  const fill = new T.HemisphereLight(0xffffff,0x59514a,1)
  softbox.position.set(-1,7,3)
  scene.add(key,rim,softbox,fill)

  let timer: ReturnType<typeof setTimeout>
  let selected = 0, active = false, started = 0, lastPush = 0
  let running = false, previewStart = 0, interrupted = false
  function watchClock(visible: boolean) {
    active = visible
    clearTimeout(timer)
    if (!visible) return
    const now = new Date()
    if (selected === PREVIEW) return
    const local = localHour(now)
    const sampleHour = phases.find(p => p.hour === selected)?.sample ?? local
    const hour = phaseAt(sampleHour).hour === 22 ? 22 : sampleHour
    if (interrupted || hour !== h) {
      interrupted = false
      h = hour
      blend(from,current,current,0)
      sample(h,target)
      started = now.getTime()
      running = true
      queue()
    }
    if (selected) return
    const next = new Date(now.getTime())
    next.setHours(local < 7 ? 7 : local >= 22 ? 31 : Math.floor(local)+1,0,0,0)
    const delay = Math.min(next.getTime()-now.getTime(), phaseAt(h).hour === 22 ? 1800000 : 240000)
    timer = setTimeout(() => watchClock(true),Math.max(100,delay))
  }
  function select(hour: number) {
    interrupted = interrupted || selected === PREVIEW
    selected = hour
    previewStart = 0
    if (hour === PREVIEW) {
      blend(from,current,current,0)
      running = true
      queue()
    }
    watchClock(active)
  }
  function step(now: number) {
    if (lastPush && !running) return false
    const demo = selected === PREVIEW
    if (demo) {
      if (!previewStart) previewStart = started = now
      const progress = T.MathUtils.clamp((now-previewStart-1000)/30000,0,1)
      h = 7 + 15*progress
      sample(h,target)
      if (progress === 1) {
        selected = 22
        interrupted = false
      }
    }
    const t = now < started ? 1 : Math.min(1,(now-started)/(demo ? 1000 : 2000))
    if (running) {
      blend(current,from,target,t*t*(3-2*t))
      running = t < 1 || selected === PREVIEW
    }
    const s = current
    edges(s,upper,lower)
    if (!running || now-lastPush >= 100 || now < lastPush) {
      const clock = selected === PREVIEW ? String(Math.floor(h)).padStart(2,'0') + ':' +
        String(Math.floor(h*60)%60).padStart(2,'0') : ''
      onPhase({ ...phaseAt(h), top: css(upper), bottom: css(lower), clock })
      lastPush = now
    }
    night.value = s.night
    shade.value = s.shade
    sky.body.value.set(s.x,s.altitude,s.moon)
    key.position.set(22*s.x,s.elevation,-3.5)
    key.color.copy(s.sun)
    key.intensity = s.key
    rim.position.set(-22*s.x,4,4)
    rim.color.copy(s.sky)
    rim.intensity = 1.5 + .42*s.night
    fill.color.copy(s.sky)
    fill.intensity = (rich ? .83 : 2.2) - .36*s.night
    softbox.intensity = .95 + .72*s.night
    return running
  }
  return { watchClock, select, step, shade, night, bufferHeight, key, frameSky: sky.frameSky }
}
