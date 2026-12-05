import React, { useState } from 'react';
import {
  Camera,
  Factory,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Tag,
} from 'lucide-react';
import { CAMERA_PRESETS, CameraPresetId } from '../kieu-du-lieu/mo-phong';

interface ControlDockProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  emissionLevel: number;
  onChangeEmission: (val: number) => void;
  timeSpeed: number;
  onChangeTimeSpeed: (val: number) => void;
  cameraPreset: CameraPresetId;
  onSelectCamera: (id: CameraPresetId) => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  onReset: () => void;
}

type OpenPanel = 'none' | 'emission' | 'speed' | 'camera';

const SPEED_OPTIONS = [0.5, 1, 2, 4];

export const ControlDock: React.FC<ControlDockProps> = ({
  isPlaying,
  onTogglePlay,
  emissionLevel,
  onChangeEmission,
  timeSpeed,
  onChangeTimeSpeed,
  cameraPreset,
  onSelectCamera,
  showLabels,
  onToggleLabels,
  onReset,
}) => {
  const [openPanel, setOpenPanel] = useState<OpenPanel>('none');

  const togglePanel = (panel: Exclude<OpenPanel, 'none'>) => {
    setOpenPanel((curr) => (curr === panel ? 'none' : panel));
  };

  const sliderBackground = `linear-gradient(to right, #38bdf8 0%, #f59e0b 50%, #ef4444 ${emissionLevel}%, rgba(255,255,255,0.2) ${emissionLevel}%, rgba(255,255,255,0.2) 100%)`;
  const speedPct = Math.min(100, Math.max(0, ((timeSpeed - 0.25) / (5 - 0.25)) * 100));
  const speedSliderBackground = `linear-gradient(to right, #38bdf8 0%, #38bdf8 ${speedPct}%, rgba(255,255,255,0.2) ${speedPct}%, rgba(255,255,255,0.2) 100%)`;

  return (
    <div className="pointer-events-none absolute bottom-3 sm:bottom-5 inset-x-2 z-20 flex flex-col items-center gap-2.5">
      {/* Popover Panel: Emissions */}
      {openPanel === 'emission' && (
        <div
          role="dialog"
          aria-label="Điều chỉnh khí thải"
          className="pointer-events-auto w-[min(390px,100%)] rounded-2xl bg-[#0f172a]/92 border border-white/20 text-white p-4 shadow-[0_16px_42px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="emission-slider"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100"
            >
              <Factory className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span>Mức độ phát thải nhà máy (SO₂, NO₂)</span>
            </label>
            <span className="font-mono-tabular text-xs font-bold text-amber-300 shrink-0">
              {emissionLevel}%
            </span>
          </div>

          <input
            id="emission-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={emissionLevel}
            onChange={(e) => onChangeEmission(Number(e.target.value))}
            style={{ background: sliderBackground }}
            className="w-full acid-slider"
          />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onChangeEmission(0)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                emissionLevel === 0
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                  : 'bg-white/8 hover:bg-white/14 text-slate-300 border border-transparent'
              }`}
            >
              0% · Mưa sạch
            </button>
            <button
              type="button"
              onClick={() => onChangeEmission(50)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                emissionLevel === 50
                  ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                  : 'bg-white/8 hover:bg-white/14 text-slate-300 border border-transparent'
              }`}
            >
              50% · Trung bình
            </button>
            <button
              type="button"
              onClick={() => onChangeEmission(100)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                emissionLevel === 100
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                  : 'bg-white/8 hover:bg-white/14 text-slate-300 border border-transparent'
              }`}
            >
              100% · Ô nhiễm nặng
            </button>
          </div>
        </div>
      )}

      {/* Popover Panel: Dedicated Simulation Speed Control */}
      {openPanel === 'speed' && (
        <div
          role="dialog"
          aria-label="Điều chỉnh tốc độ thời gian"
          className="pointer-events-auto w-[min(360px,100%)] rounded-2xl bg-[#0f172a]/92 border border-white/20 text-white p-4 shadow-[0_16px_42px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="speed-slider"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100"
            >
              <Gauge className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>Tốc độ mô phỏng</span>
            </label>
            <span className="font-mono-tabular text-xs font-bold text-sky-300 shrink-0">
              {timeSpeed}x
            </span>
          </div>

          <input
            id="speed-slider"
            type="range"
            min={0.25}
            max={5}
            step={0.25}
            value={timeSpeed}
            onChange={(e) => onChangeTimeSpeed(Number(e.target.value))}
            style={{ background: speedSliderBackground }}
            className="w-full acid-slider"
          />

          <div className="flex items-center justify-between gap-1.5">
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeTimeSpeed(spd)}
                className={`flex-1 py-1.5 rounded-lg font-mono-tabular text-xs font-semibold transition-colors cursor-pointer ${
                  timeSpeed === spd
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'bg-white/8 text-slate-200 hover:bg-white/15'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popover Panel: Quick Camera Views */}
      {openPanel === 'camera' && (
        <div
          role="dialog"
          aria-label="Chọn góc nhìn nhanh"
          className="pointer-events-auto w-[min(360px,100%)] rounded-2xl bg-[#0f172a]/92 border border-white/20 text-white p-2.5 shadow-[0_16px_42px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] flex flex-col gap-1.5"
        >
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => {
            const preset = CAMERA_PRESETS[id];
            const active = cameraPreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectCamera(id);
                  setOpenPanel('none');
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/25 text-sky-100 border border-sky-400/50'
                    : 'bg-white/5 hover:bg-white/12 text-slate-200 border border-transparent'
                }`}
              >
                <span className="truncate">{preset.label}</span>
                {active && (
                  <span className="text-[10px] font-semibold text-sky-300 shrink-0">
                    Đang chọn
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Floating Bottom Pill Bar */}
      <nav
        aria-label="Thanh điều khiển mô phỏng"
        className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 rounded-full bg-[#0f172a]/86 border border-white/22 shadow-[0_14px_38px_rgba(15,23,42,0.42),inset_0_1px_0_rgba(255,255,255,0.2)] overflow-x-auto max-w-full"
      >
        {/* Play / Pause */}
        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPlaying
              ? 'bg-sky-500 hover:bg-sky-400 text-white'
              : 'bg-emerald-500 hover:bg-emerald-400 text-white'
          }`}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5 shrink-0" /> : <Play className="w-3.5 h-3.5 shrink-0" />}
          <span>{isPlaying ? 'Tạm dừng' : 'Chạy'}</span>
        </button>

        {/* Visible Speed Control */}
        <button
          type="button"
          onClick={() => togglePanel('speed')}
          aria-expanded={openPanel === 'speed'}
          className={`flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            openPanel === 'speed'
              ? 'bg-white text-slate-900'
              : 'bg-white/10 hover:bg-white/18 text-slate-100'
          }`}
        >
          <Gauge className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Tốc độ</span>
          <span
            className={`font-mono-tabular text-[11px] font-bold ${
              openPanel === 'speed' ? 'text-sky-600' : 'text-sky-300'
            }`}
          >
            {timeSpeed}x
          </span>
        </button>

        {/* Emissions */}
        <button
          type="button"
          onClick={() => togglePanel('emission')}
          aria-expanded={openPanel === 'emission'}
          className={`flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            openPanel === 'emission'
              ? 'bg-white text-slate-900'
              : 'bg-white/10 hover:bg-white/18 text-slate-100'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Điều chỉnh khí thải</span>
          <span className="sm:hidden">Khí thải</span>
          <span
            className={`font-mono-tabular text-[11px] font-bold ${
              openPanel === 'emission' ? 'text-orange-600' : 'text-amber-300'
            }`}
          >
            {emissionLevel}%
          </span>
        </button>

        {/* Camera Presets */}
        <button
          type="button"
          onClick={() => togglePanel('camera')}
          aria-expanded={openPanel === 'camera'}
          className={`flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            openPanel === 'camera'
              ? 'bg-white text-slate-900'
              : 'bg-white/10 hover:bg-white/18 text-slate-100'
          }`}
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span>Góc nhìn</span>
        </button>

        {/* Toggle 3D Labels */}
        <button
          type="button"
          onClick={onToggleLabels}
          aria-pressed={showLabels}
          className={`flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            showLabels
              ? 'bg-sky-500/25 border border-sky-400/50 text-sky-100 hover:bg-sky-500/35'
              : 'bg-white/10 border border-transparent hover:bg-white/18 text-slate-300'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Nhãn chú thích</span>
          <span className="md:hidden">Nhãn</span>
        </button>

        {/* Reset Environment */}
        <button
          type="button"
          onClick={() => {
            onReset();
            setOpenPanel('none');
          }}
          title="Khôi phục môi trường"
          className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full bg-white/10 hover:bg-white/18 text-slate-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Khôi phục môi trường</span>
          <span className="md:hidden">Khôi phục</span>
        </button>
      </nav>
    </div>
  );
};
