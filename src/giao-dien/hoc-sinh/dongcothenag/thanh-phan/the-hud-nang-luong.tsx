import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  formatEnergy,
  SCENES,
  type EnergyResult,
  type SceneId,
} from '../vat-ly/nang-luong';

interface EnergyHudCardProps {
  activeScene: SceneId;
  energy: EnergyResult;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function EnergyHudCard({
  activeScene,
  energy,
  isCollapsed,
  onToggleCollapse,
}: EnergyHudCardProps) {
  const scene = SCENES[activeScene];

  return (
    <aside
      aria-label="Bảng theo dõi cơ năng"
      className="pointer-events-auto absolute top-3 left-3 z-20 w-[min(296px,calc(100%-24px))] sm:top-4 sm:left-4 sm:w-[312px]"
    >
      <div className="glass-panel rounded-2xl text-slate-100 transition-all duration-200">
        {/* Compact Header Row */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300/90">
              <span>KHTN 9</span>
              <span aria-hidden="true">·</span>
              <span>Hình 2.3</span>
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <h1 className="font-mono-num text-sm font-bold tracking-tight text-white whitespace-nowrap">
                W = W<sub className="text-[10px]">đ</sub> + W<sub className="text-[10px]">t</sub>
              </h1>
              {isCollapsed && (
                <span className="font-mono-num text-xs font-semibold text-emerald-400 truncate">
                  = {formatEnergy(energy.w)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? 'Mở rộng bảng năng lượng' : 'Thu gọn bảng năng lượng'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-200 transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>

        {/* Collapsible Body: 3 Color-Coded Energy Bars + Dynamic Concept Explanation */}
        {!isCollapsed && (
          <div className="border-t border-white/10 px-3.5 pt-2.5 pb-3 space-y-2.5">
            {/* Bar 1: Kinetic Energy (Orange) */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-orange-300 whitespace-nowrap">
                  Động năng{' '}
                  <span className="text-[11px] text-slate-300/80">(½mv²)</span>
                </span>
                <span className="font-mono-num font-semibold text-white whitespace-nowrap">
                  {formatEnergy(energy.wd)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-[width] duration-150 ease-out"
                  style={{ width: `${energy.wdPercentOfMax}%` }}
                />
              </div>
            </div>

            {/* Bar 2: Potential Energy (Blue) */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-sky-300 whitespace-nowrap">
                  Thế năng{' '}
                  <span className="text-[11px] text-slate-300/80">
                    ({activeScene === 'satellite' ? 'hấp dẫn' : 'mgh'})
                  </span>
                </span>
                <span className="font-mono-num font-semibold text-white whitespace-nowrap">
                  {formatEnergy(energy.wt)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-[width] duration-150 ease-out"
                  style={{ width: `${energy.wtPercentOfMax}%` }}
                />
              </div>
            </div>

            {/* Bar 3: Total Mechanical Energy (Green) */}
            <div className="space-y-1 pt-0.5">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-300 whitespace-nowrap">
                  Cơ năng <span className="text-[11px] text-slate-300/80">(W)</span>
                </span>
                <span className="font-mono-num font-bold text-emerald-300 whitespace-nowrap">
                  {formatEnergy(energy.w)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-[width] duration-150 ease-out"
                  style={{ width: `${energy.wPercentOfMax}%` }}
                />
              </div>
            </div>

            {/* Dynamic Concise Educational Explanation */}
            <div className="border-t border-white/10 pt-2">
              <p className="text-[12px] leading-relaxed text-slate-200/95">
                {scene.explanation}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {scene.datumLabel}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
