import type { PaintCode, VehicleProfile } from '../services/types'

export interface PaintSpec {
  code: PaintCode
  name: string
  hex: string
  metallic: number
  roughness: number
  clearcoat: number
  clearcoatRoughness: number
  envMapIntensity: number
  swatch: string
}

export const PAINT_SPECS: Record<PaintCode, PaintSpec> = {
  solid_black: {
    code: 'solid_black',
    name: '星空黑',
    hex: '#202329',
    metallic: 0.57, roughness: 0.215,
    clearcoat: 0.51, clearcoatRoughness: 0.18, envMapIntensity: 1.01,
    swatch: 'linear-gradient(135deg, #272d3a 0%, #090b10 100%)',
  },
  pearl_white: {
    code: 'pearl_white',
    name: '珍珠白',
    hex: '#e4e8f0',
    metallic: 0.34, roughness: 0.24,
    clearcoat: 0.46, clearcoatRoughness: 0.21, envMapIntensity: 0.95,
    swatch: 'linear-gradient(135deg, #ffffff 0%, #cfd6e3 100%)',
  },
  stealth_grey: {
    code: 'stealth_grey',
    name: '星空灰',
    hex: '#3b4352',
    metallic: 0.61, roughness: 0.255,
    clearcoat: 0.48, clearcoatRoughness: 0.195, envMapIntensity: 1,
    swatch: 'linear-gradient(135deg, #5e687a 0%, #272d38 100%)',
  },
  deep_blue: {
    code: 'deep_blue',
    name: '深海蓝',
    hex: '#1b3f7a',
    metallic: 0.56, roughness: 0.23,
    clearcoat: 0.52, clearcoatRoughness: 0.19, envMapIntensity: 0.99,
    swatch: 'linear-gradient(135deg, #3266bd 0%, #10264c 100%)',
  },
  ultra_red: {
    code: 'ultra_red',
    name: '烈焰红',
    hex: '#8f1924',
    metallic: 0.52, roughness: 0.22,
    clearcoat: 0.53, clearcoatRoughness: 0.185, envMapIntensity: 0.97,
    swatch: 'linear-gradient(135deg, #c92535 0%, #5e0d15 100%)',
  },
  quicksilver: {
    code: 'quicksilver',
    name: '快银',
    hex: '#8d96a6',
    metallic: 0.63, roughness: 0.21,
    clearcoat: 0.47, clearcoatRoughness: 0.19, envMapIntensity: 1.04,
    swatch: 'linear-gradient(135deg, #b8c2d1 0%, #5e6675 100%)',
  },
  matte_black: {
    code: 'matte_black', name: '哑光黑', hex: '#24272b',
    metallic: 0.12, roughness: 0.57,
    clearcoat: 0.065, clearcoatRoughness: 0.46, envMapIntensity: 0.68,
    swatch: 'linear-gradient(145deg,#41454b,#1b1e22)',
  },
  glacier_blue: {
    code: 'glacier_blue', name: '冰川蓝', hex: '#a4c9dc',
    metallic: 0.49, roughness: 0.265,
    clearcoat: 0.43, clearcoatRoughness: 0.22, envMapIntensity: 1.02,
    swatch: 'linear-gradient(145deg,#e0f4fc,#81abc3)',
  },
  cream_white: {
    code: 'cream_white', name: '奶油白', hex: '#f4e7d2',
    metallic: 0.21, roughness: 0.3,
    clearcoat: 0.36, clearcoatRoughness: 0.25, envMapIntensity: 0.89,
    swatch: 'linear-gradient(145deg,#fffaf0,#e7d4b7)',
  },
}

export function validPaint(value: unknown): value is PaintCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PAINT_SPECS, value)
}

export type PreviewState = 'parked' | 'driving' | 'charging' | 'auto'
export function paintSpec(value: unknown) {
  return PAINT_SPECS[validPaint(value) ? value : 'solid_black']
}

export function statusIcon(state?: string) {
  switch (state) {
    case 'charging': return '/static/state-charging.png'
    case 'driving': return '/static/state-driving.png'
    case 'parked': return '/static/state-parked.png'
    default: return '/static/state-unknown.png'
  }
}

// Keep the renderer's fallback paint out of the actual vehicle profile.
export function normalizeProfile(raw: VehicleProfile): VehicleProfile {
  const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''
  const knownModel = ['model3_highland', 'modely', 'model3', 'models'].includes(raw.modelCode)
  return {
    ...raw,
    nickname: text(raw.nickname) || text(raw.modelName) || '我的车辆',
    modelCode: knownModel ? raw.modelCode : 'unknown',
    modelName: text(raw.modelName) || '车型待同步',
    paintCode: validPaint(raw.paintCode) ? raw.paintCode : 'unknown',
    paintName: text(raw.paintName) || '车漆待同步',
    wheelName: text(raw.wheelName) || '轮毂待同步',
  }
}
