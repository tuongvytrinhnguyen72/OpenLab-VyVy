import type { CSSProperties } from 'react';
import {
  Compass,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  formatHeight,
  formatVelocity,
  SCENE_ORDER,
  SCENES,
  type SceneId,
  type SceneParams,
} from '../vat-ly/nang-luong';

interface BottomControlDockProps {
  activeScene: SceneId;
  params: SceneParams;
  isPlaying: boolean;
  isParamsOpen: boolean;
  showAnnotations: boolean;
  onSelectScene: (id: SceneId) => void;
  onTogglePlay: () => void;
  onToggleParams: () => void;
  onToggleAnnotations: () => void;
  onChangeParam: (key: 'v' | 'h' | 'm' | 'vOpposite', value: number) => void;
  onChangePosition: (value: number) => void;
  onResetParams: () => void;
}

export function BottomControlDock({
  activeScene,
  params,
  isPlaying,
  isParamsOpen,
  showAnnotations,
  onSelectScene,
  onTogglePlay,
  onToggleParams,
  onToggleAnnotations,
  onChangeParam,
  onChangePosition,
  onResetParams,
}: BottomControlDockProps) {
  const scene = SCENES[activeScene];
  const formattedPosition =
    scene.posSpec.unit === '°'
      ? `${Math.round(params.position)}°`
      : `${Math.round(params.position)} ${scene.posSpec.unit}`;

  return (
    <div className="pointer-events-none absolute right-2 bottom-3 left-2 z-20 flex flex-col items-center gap-2.5 sm:bottom-5">
      {/* Compact Collapsible Parameters Popover (Closed by Default) */}
      {isParamsOpen && (
        <div
          role="dialog"
          aria-label="Điều chỉnh thông số vật lí"
          className="glass-panel pointer-events-auto max-h-[62%] w-full max-w-[360px] overflow-y-auto rounded-2xl p-3.5 text-slate-100"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-white">
              Thông số · <span className="font-normal text-slate-300">{scene.title}</span>
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onResetParams}
                title="Đặt lại thông số mặc định"
                className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/20 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Đặt lại</span>
              </button>
              <button
                type="button"
                onClick={onToggleParams}
                aria-label="Đóng bảng thông số"
                className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10 text-slate-300 transition-colors hover:bg-white/20 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {/* Primary Velocity Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-v" className="font-medium text-orange-300">
                  {scene.vSpec.label}
                </label>
                <span className="font-mono-num font-semibold text-white">
                  {formatVelocity(activeScene, params.v)}
                </span>
              </div>
              <input
                id="slider-v"
                type="range"
                min={scene.vSpec.min}
                max={scene.vSpec.max}
                step={scene.vSpec.step}
                value={params.v}
                onChange={(e) => onChangeParam('v', parseFloat(e.target.value))}
                style={{ '--slider-accent': '#f97316' } as CSSProperties}
                className="energy-slider"
              />
            </div>

            {/* Oncoming Car Velocity Slider (Car Bridge Scene) */}
            {scene.vOppositeSpec && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="slider-v-opposite" className="font-medium text-slate-300">
                    {scene.vOppositeSpec.label}
                  </label>
                  <span className="font-mono-num font-semibold text-white">
                    {formatVelocity(activeScene, params.vOpposite ?? 16)}
                  </span>
                </div>
                <input
                  id="slider-v-opposite"
                  type="range"
                  min={scene.vOppositeSpec.min}
                  max={scene.vOppositeSpec.max}
                  step={scene.vOppositeSpec.step}
                  value={params.vOpposite ?? 16}
                  onChange={(e) => onChangeParam('vOpposite', parseFloat(e.target.value))}
                  style={{ '--slider-accent': '#cbd5e1' } as CSSProperties}
                  className="energy-slider"
                />
              </div>
            )}

            {/* Position Slider (Paraglider flight angle / Satellite orbit angle / Red car bridge span) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-pos" className="font-medium text-violet-300">
                  {scene.posSpec.label}
                </label>
                <span className="font-mono-num font-semibold text-white">
                  {formattedPosition}
                </span>
              </div>
              <input
                id="slider-pos"
                type="range"
                min={scene.posSpec.min}
                max={scene.posSpec.max}
                step={scene.posSpec.step}
                value={Math.round(params.position)}
                onChange={(e) => onChangePosition(parseFloat(e.target.value))}
                style={{ '--slider-accent': '#a78bfa' } as CSSProperties}
                className="energy-slider"
              />
            </div>

            {/* Height Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-h" className="font-medium text-sky-300">
                  {scene.hSpec.label}
                </label>
                <span className="font-mono-num font-semibold text-white">
                  {formatHeight(activeScene, params.h)}
                </span>
              </div>
              <input
                id="slider-h"
                type="range"
                min={scene.hSpec.min}
                max={scene.hSpec.max}
                step={scene.hSpec.step}
                value={params.h}
                onChange={(e) => onChangeParam('h', parseFloat(e.target.value))}
                style={{ '--slider-accent': '#38bdf8' } as CSSProperties}
                className="energy-slider"
              />
            </div>

            {/* Mass Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-m" className="font-medium text-emerald-300">
                  {scene.mSpec.label}
                </label>
                <span className="font-mono-num font-semibold text-white">
                  {params.m.toLocaleString('vi-VN')} {scene.mSpec.unit}
                </span>
              </div>
              <input
                id="slider-m"
                type="range"
                min={scene.mSpec.min}
                max={scene.mSpec.max}
                step={scene.mSpec.step}
                value={params.m}
                onChange={(e) => onChangeParam('m', parseFloat(e.target.value))}
                style={{ '--slider-accent': '#10b981' } as CSSProperties}
                className="energy-slider"
              />
            </div>
          </div>
        </div>
      )}

      {/* Ultra-Compact Floating Pill Bar */}
      <nav
        aria-label="Thanh điều khiển mô phỏng"
        className="glass-panel pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5"
      >
        {/* 3 Quick Scene Switcher Buttons */}
        <div className="flex items-center gap-1" role="tablist" aria-label="Chọn khung cảnh">
          {SCENE_ORDER.map((id) => {
            const item = SCENES[id];
            const active = activeScene === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectScene(id)}
                className={`h-9 rounded-full px-3 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 sm:px-3.5 ${
                  active
                    ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/35'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="hidden sm:inline">{item.shortLabel}</span>
                <span className="sm:hidden">{item.compactLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="mx-0.5 h-5 w-px shrink-0 bg-white/15" aria-hidden="true" />

        {/* Play / Pause Button */}
        <button
          type="button"
          onClick={onTogglePlay}
          title={isPlaying ? 'Tạm dừng mô phỏng' : 'Tiếp tục mô phỏng'}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/12 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span className="hidden md:inline">{isPlaying ? 'Tạm dừng' : 'Chạy'}</span>
        </button>

        {/* Parameters Popover Toggle */}
        <button
          type="button"
          onClick={onToggleParams}
          aria-expanded={isParamsOpen}
          title="Chỉnh thông số vận tốc, vị trí, độ cao, khối lượng"
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 ${
            isParamsOpen
              ? 'bg-white text-slate-900'
              : 'text-slate-100 hover:bg-white/12'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Thông số</span>
        </button>

        {/* Labels & Vectors Toggle */}
        <button
          type="button"
          onClick={onToggleAnnotations}
          aria-pressed={showAnnotations}
          title="Bật/tắt đường gióng độ cao h và vectơ vận tốc v"
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 ${
            showAnnotations
              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-inset ring-amber-400/40'
              : 'text-slate-300 hover:bg-white/12 hover:text-white'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Nhãn &amp; Vectơ</span>
        </button>
      </nav>
    </div>
  );
}
