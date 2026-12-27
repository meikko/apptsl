import { computed, ref, watch } from 'vue'
import { PAINT_SPECS, paintSpec, validPaint } from '../utils/vehicleAppearance'
import type { PaintCode } from './types'
import { useApptslStore } from './store'

const manual = ref<PaintCode | null>(null)
export function useAppearance() {
  const { activeVehicle: car, state } = useApptslStore()
  const paintKey = computed(() => car.value
    ? 'apptsl.paint.v1.' + (state.isMockMode ? 'mock.' : 'real.') + car.value.id : '')
  watch(paintKey, key => {
    manual.value = null
    if (!key) return
    try {
      const cached = uni.getStorageSync(key)
      if (validPaint(cached)) manual.value = cached
    } catch { /* Storage may be unavailable. */ }
  }, { immediate: true, flush: 'sync' })
  const paint = computed(() => {
    const code = manual.value || car.value?.paintCode
    return paintSpec(code)
  })
  function choosePaint(code: PaintCode | null) {
    if (!paintKey.value) return
    manual.value = code
    try {
      if (code) uni.setStorageSync(paintKey.value, code)
      else uni.removeStorageSync(paintKey.value)
    } catch { uni.showToast({ title: '外观偏好未能保存', icon: 'none' }) }
  }
  return { manual, paint, choosePaint, paints: Object.values(PAINT_SPECS) }
}
