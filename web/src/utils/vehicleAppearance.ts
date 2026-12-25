import type { PaintCode } from '../services/types'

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
export function statusIcon(state?: string) {
  const path = state === 'charging' ? 'M14 2 4 14h7l-1 8 10-12h-7z'
    : state === 'driving' ? 'M8 3 3 21M16 3l5 18M12 4v3m0 4v3m0 4v3'
    : state === 'parked' ? 'M8 19V5h5a4 4 0 0 1 0 8H8'
    : 'M3 15h18v-4l-3-1-2-5H8l-2 5-3 1zM6 10h12M5 15v3m14-3v3'
  const stroke = state === 'charging' ? '#418467' : state === 'driving' ? '#446e99' : state === 'parked' ? '#92692e' : '#525d69'
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`)
}
