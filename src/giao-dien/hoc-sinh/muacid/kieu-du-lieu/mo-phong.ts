export type CameraPresetId = 'overview' | 'cloud' | 'impact';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  overview: {
    id: 'overview',
    label: 'Toàn cảnh chu trình',
    shortLabel: 'Toàn cảnh',
    position: [0.5, 13.5, 26.5],
    target: [-0.5, 4.2, 0],
  },
  cloud: {
    id: 'cloud',
    label: 'Phóng to Đám mây (Phản ứng)',
    shortLabel: 'Đám mây',
    position: [0.5, 12.2, 13.5],
    target: [-1.8, 10.6, -0.5],
  },
  impact: {
    id: 'impact',
    label: 'Phóng to Tác hại (Rừng & Công trình)',
    shortLabel: 'Tác hại',
    position: [-5.8, 6.2, 13.8],
    target: [-6.8, 2.2, 1.2],
  },
};

export interface SimulationTelemetry {
  rainPh: number;
  lakePh: number;
  cloudAcidity: number; // 0..1
  damageLevel: number; // 0..1
  activeStage: 1 | 2 | 3;
}

export interface LabelAnchorConfig {
  id: string;
  text: string;
  tone: 'gas' | 'vapor' | 'acid' | 'forest' | 'structure' | 'water';
  worldPosition: [number, number, number];
}

export const LABEL_ANCHORS: LabelAnchorConfig[] = [
  {
    id: 'gas',
    text: 'Khí thải SO₂, NO₂',
    tone: 'gas',
    worldPosition: [9.2, 10.2, 0.2],
  },
  {
    id: 'vapor',
    text: 'Hơi nước (H₂O)',
    tone: 'vapor',
    worldPosition: [1.6, 5.8, 3.4],
  },
  {
    id: 'acid-rain',
    text: 'Mưa acid (H₂SO₄, HNO₃)',
    tone: 'acid',
    worldPosition: [-6.5, 10.4, 0.2],
  },
  {
    id: 'forest',
    text: 'Rừng cây',
    tone: 'forest',
    worldPosition: [-11.5, 6.6, -2.5],
  },
  {
    id: 'structure',
    text: 'Công trình đá & kim loại',
    tone: 'structure',
    worldPosition: [-5.4, 4.3, 3.2],
  },
  {
    id: 'lake',
    text: 'Hồ nước',
    tone: 'water',
    worldPosition: [-0.2, 1.1, 4.8],
  },
];
