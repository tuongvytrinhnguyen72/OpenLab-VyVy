export type SceneId = 'car' | 'paraglider' | 'satellite';

export interface SceneParams {
  v: number; // Velocity in m/s
  h: number; // Height in m (car, paraglider) or km (satellite)
  m: number; // Mass in kg
  position: number; // Position along path (m for car, degrees 0..360 for paraglider & satellite)
  positionRev: number; // Monotonic revision bumped when user manually scrubs position or resets
  vOpposite?: number; // Oncoming silver car velocity in m/s (car scene)
}

export interface SliderSpec {
  min: number;
  max: number;
  step: number;
  unit: string;
  label: string;
}

export interface SceneDefinition {
  id: SceneId;
  shortLabel: string;
  compactLabel: string;
  title: string;
  datumLabel: string;
  wtFormulaHint: string;
  explanation: string;
  defaults: SceneParams;
  vSpec: SliderSpec;
  vOppositeSpec?: SliderSpec;
  posSpec: SliderSpec;
  hSpec: SliderSpec;
  mSpec: SliderSpec;
}

export const GRAVITY_G = 9.8; // m/s^2
export const EARTH_RADIUS_M = 6_371_000; // m
export const EARTH_GM = 3.986004418e14; // G * M_Earth (m^3/s^2)

export const SCENES: Record<SceneId, SceneDefinition> = {
  car: {
    id: 'car',
    shortLabel: 'a) Ô tô trên cầu',
    compactLabel: 'a) Ô tô',
    title: 'Ô tô đang chạy trên cầu dây văng',
    datumLabel: 'Mốc thế năng: Mặt nước (h = 0 m)',
    wtFormulaHint: 'm·g·h',
    explanation:
      'Ô tô vừa có động năng vì đang chuyển động trên cầu, vừa có thế năng vì ở độ cao h so với mặt nước.',
    defaults: { v: 20, h: 25, m: 1500, position: -10, positionRev: 0, vOpposite: 16 },
    vSpec: { min: 0, max: 45, step: 1, unit: 'm/s', label: 'Vận tốc xe đỏ (v)' },
    vOppositeSpec: {
      min: 0,
      max: 45,
      step: 1,
      unit: 'm/s',
      label: 'Vận tốc xe bạc ngược chiều',
    },
    posSpec: { min: -48, max: 48, step: 1, unit: 'm', label: 'Vị trí xe đỏ trên cầu' },
    hSpec: { min: 5, max: 60, step: 1, unit: 'm', label: 'Độ cao cầu h' },
    mSpec: { min: 800, max: 3000, step: 50, unit: 'kg', label: 'Khối lượng m' },
  },
  paraglider: {
    id: 'paraglider',
    shortLabel: 'b) Dù lượn',
    compactLabel: 'b) Dù lượn',
    title: 'Dù lượn đang lướt trên vịnh biển',
    datumLabel: 'Mốc thế năng: Mặt biển (h = 0 m)',
    wtFormulaHint: 'm·g·h',
    explanation:
      'Dù lượn vừa có động năng vì đang lướt đi trong không khí, vừa có thế năng vì ở độ cao h so với mặt biển.',
    defaults: { v: 12, h: 120, m: 85, position: 72, positionRev: 0 },
    vSpec: { min: 0, max: 28, step: 0.5, unit: 'm/s', label: 'Vận tốc gió lướt v' },
    posSpec: { min: 0, max: 360, step: 1, unit: '°', label: 'Vị trí người nhảy dù' },
    hSpec: { min: 20, max: 300, step: 5, unit: 'm', label: 'Độ cao bay h' },
    mSpec: { min: 50, max: 150, step: 5, unit: 'kg', label: 'Khối lượng m' },
  },
  satellite: {
    id: 'satellite',
    shortLabel: 'c) Vệ tinh',
    compactLabel: 'c) Vệ tinh',
    title: 'Vệ tinh nhân tạo quanh Trái Đất',
    datumLabel: 'Mốc thế năng: Mặt đất (h = 0 km)',
    wtFormulaHint: 'GMm(1/R − 1/(R+h))',
    explanation:
      'Vệ tinh vừa có động năng vì chuyển động tốc độ cao trên quỹ đạo, vừa có thế năng hấp dẫn vì ở độ cao h so với mặt đất.',
    defaults: { v: 7600, h: 500, m: 800, position: 37, positionRev: 0 },
    vSpec: { min: 0, max: 10500, step: 100, unit: 'm/s', label: 'Vận tốc quỹ đạo v' },
    posSpec: { min: 0, max: 360, step: 1, unit: '°', label: 'Vị trí vệ tinh trên quỹ đạo' },
    hSpec: { min: 200, max: 2000, step: 25, unit: 'km', label: 'Độ cao quỹ đạo h' },
    mSpec: { min: 200, max: 3000, step: 50, unit: 'kg', label: 'Khối lượng m' },
  },
};

export const SCENE_ORDER: SceneId[] = ['car', 'paraglider', 'satellite'];

export interface EnergyResult {
  wd: number; // Kinetic energy (J)
  wt: number; // Potential energy (J)
  w: number; // Mechanical energy (J)
  wdPercentOfMax: number;
  wtPercentOfMax: number;
  wPercentOfMax: number;
  wdShare: number; // 0..100 share of total W
  wtShare: number; // 0..100 share of total W
}

export function computePotentialEnergy(
  sceneId: SceneId,
  params: Pick<SceneParams, 'h' | 'm'>
): number {
  if (sceneId === 'satellite') {
    const hMeters = params.h * 1000;
    // Gravitational potential energy relative to Earth's surface (h = 0):
    // Wt = G * M_E * m * (1/R_E - 1/(R_E + h))
    return EARTH_GM * params.m * (1 / EARTH_RADIUS_M - 1 / (EARTH_RADIUS_M + hMeters));
  }
  return params.m * GRAVITY_G * params.h;
}

export function computeEnergy(sceneId: SceneId, params: SceneParams): EnergyResult {
  const wd = 0.5 * params.m * params.v * params.v;
  const wt = computePotentialEnergy(sceneId, params);
  const w = wd + wt;

  // Reference upper bound for visual bar scaling so user clearly sees bars grow/shrink
  const spec = SCENES[sceneId];
  const maxRefWd = 0.5 * spec.mSpec.max * spec.vSpec.max * spec.vSpec.max * 0.45;
  const maxRefWt = computePotentialEnergy(sceneId, {
    h: spec.hSpec.max,
    m: spec.mSpec.max * 0.65,
  });
  const scaleCeiling = Math.max(w * 1.05, maxRefWd + maxRefWt, 1);

  const clampPct = (val: number) => Math.max(val > 0 ? 1.5 : 0, Math.min(100, (val / scaleCeiling) * 100));

  const wdShare = w > 0 ? (wd / w) * 100 : 0;
  const wtShare = w > 0 ? (wt / w) * 100 : 0;

  return {
    wd,
    wt,
    w,
    wdPercentOfMax: clampPct(wd),
    wtPercentOfMax: clampPct(wt),
    wPercentOfMax: clampPct(w),
    wdShare,
    wtShare,
  };
}

export function formatEnergy(joules: number): string {
  if (!Number.isFinite(joules) || joules <= 0) return '0 J';
  if (joules < 1_000) {
    return `${joules.toFixed(joules < 10 ? 1 : 0)} J`;
  }
  if (joules < 1_000_000) {
    const kj = joules / 1_000;
    return `${kj.toFixed(kj < 10 ? 2 : kj < 100 ? 1 : 0)} kJ`;
  }
  if (joules < 1_000_000_000) {
    const mj = joules / 1_000_000;
    return `${mj.toFixed(mj < 10 ? 2 : mj < 100 ? 1 : 0)} MJ`;
  }
  const gj = joules / 1_000_000_000;
  return `${gj.toFixed(gj < 10 ? 2 : 1)} GJ`;
}

export function formatVelocity(sceneId: SceneId, v: number): string {
  if (sceneId === 'satellite') {
    return `${v.toLocaleString('vi-VN')} m/s`;
  }
  return `${Number.isInteger(v) ? v : v.toFixed(1)} m/s`;
}

export function formatHeight(sceneId: SceneId, h: number): string {
  const unit = SCENES[sceneId].hSpec.unit;
  return `${h.toLocaleString('vi-VN')} ${unit}`;
}
