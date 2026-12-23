import type { PaintCode, VehicleModelCode, VehicleProfile } from '../services/types'

export interface PaintSpec {
  code: PaintCode
  name: string
  hex: string
  metallic: number
  roughness: number
  swatch: string
}

export interface ModelSpec {
  code: VehicleModelCode
  label: string
  glbPath: string
  scaleY: number
  scaleZ: number
  scaleX: number
}

export const PAINT_SPECS: Record<PaintCode, PaintSpec> = {
  solid_black: {
    code: 'solid_black',
    name: '星空黑 (曜石黑)',
    hex: '#11151d',
    metallic: 0.86,
    roughness: 0.16,
    swatch: 'linear-gradient(135deg, #272d3a 0%, #090b10 100%)',
  },
  pearl_white: {
    code: 'pearl_white',
    name: '珍珠白',
    hex: '#e4e8f0',
    metallic: 0.38,
    roughness: 0.20,
    swatch: 'linear-gradient(135deg, #ffffff 0%, #cfd6e3 100%)',
  },
  stealth_grey: {
    code: 'stealth_grey',
    name: '星空灰',
    hex: '#3b4352',
    metallic: 0.78,
    roughness: 0.22,
    swatch: 'linear-gradient(135deg, #5e687a 0%, #272d38 100%)',
  },
  deep_blue: {
    code: 'deep_blue',
    name: '深海蓝',
    hex: '#1b3f7a',
    metallic: 0.80,
    roughness: 0.20,
    swatch: 'linear-gradient(135deg, #3266bd 0%, #10264c 100%)',
  },
  ultra_red: {
    code: 'ultra_red',
    name: '烈焰红',
    hex: '#8f1924',
    metallic: 0.82,
    roughness: 0.18,
    swatch: 'linear-gradient(135deg, #c92535 0%, #5e0d15 100%)',
  },
  quicksilver: {
    code: 'quicksilver',
    name: '快银',
    hex: '#8d96a6',
    metallic: 0.90,
    roughness: 0.17,
    swatch: 'linear-gradient(135deg, #b8c2d1 0%, #5e6675 100%)',
  },
}

export const MODEL_SPECS: Record<VehicleModelCode, ModelSpec> = {
  model3_highland: {
    code: 'model3_highland',
    label: 'Model 3 焕新版',
    glbPath: '/static/models/model3-highland.glb',
    scaleX: 1.0,
    scaleY: 1.0,
    scaleZ: 1.0,
  },
  modely: {
    code: 'modely',
    label: 'Model Y',
    glbPath: '/static/models/model3-highland.glb',
    scaleX: 1.04,
    scaleY: 1.13,
    scaleZ: 1.01,
  },
  model3: {
    code: 'model3',
    label: 'Model 3',
    glbPath: '/static/models/model3-highland.glb',
    scaleX: 1.0,
    scaleY: 1.01,
    scaleZ: 0.99,
  },
  models: {
    code: 'models',
    label: 'Model S',
    glbPath: '/static/models/model3-highland.glb',
    scaleX: 1.06,
    scaleY: 0.99,
    scaleZ: 1.07,
  },
}

/**
 * Resolves 3D model URL for both H5 (same-origin static) and WeChat Mini Program (optional HTTPS base).
 */
export function resolveVehicleAppearance(vehicle: VehicleProfile, paintOverride?: PaintCode | null) {
  const model = MODEL_SPECS[vehicle.modelCode] || MODEL_SPECS.model3_highland
  const paint = PAINT_SPECS[paintOverride || vehicle.paintCode] || PAINT_SPECS.solid_black
  const base = (import.meta.env.VITE_3D_MODEL_BASE as string | undefined) || ''
  const modelUrl = base ? base.replace(/\/$/, '') + model.glbPath : model.glbPath
  return {
    model,
    paint,
    modelUrl,
  }
}
