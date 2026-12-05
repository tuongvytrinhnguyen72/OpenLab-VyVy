import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  FlaskConical,
  ShieldAlert,
} from 'lucide-react';
import { SimulationTelemetry } from '../kieu-du-lieu/mo-phong';

interface InfoCardProps {
  telemetry: SimulationTelemetry;
  emissionLevel: number;
}

export const InfoCard: React.FC<InfoCardProps> = ({ telemetry, emissionLevel }) => {
  const [collapsed, setCollapsed] = useState(false);

  const { rainPh, lakePh, damageLevel } = telemetry;

  // Map pH 6.5 (left, 0%) -> pH 3.5 (right, 100%)
  const phProgress = Math.min(100, Math.max(0, ((6.5 - rainPh) / (6.5 - 3.5)) * 100));

  const getPhStatus = () => {
    if (rainPh >= 5.6) {
      return {
        label: 'Mưa tự nhiên sạch',
        colorClass: 'text-emerald-300',
        Icon: CheckCircle2,
      };
    }
    if (rainPh >= 4.5) {
      return {
        label: 'Mưa acid nhẹ',
        colorClass: 'text-amber-300',
        Icon: AlertTriangle,
      };
    }
    return {
      label: 'Mưa acid nặng',
      colorClass: 'text-rose-300',
      Icon: ShieldAlert,
    };
  };

  const getImpactSummary = () => {
    if (emissionLevel <= 5 && damageLevel < 0.1) {
      return 'Hệ sinh thái cân bằng: rừng thông và cây lá rộng xanh tươi, tượng đá và cầu thép bền vững, nước hồ trong sạch.';
    }
    if (damageLevel < 0.32) {
      return 'Giai đoạn đầu: lá cây bắt đầu ngả vàng, bề mặt đá vôi có dấu hiệu xói mòn nhẹ, pH hồ giảm dần.';
    }
    if (damageLevel < 0.68) {
      return 'Tác hại rõ rệt: ăn mòn kim loại gây gỉ sét, loang lổ bề mặt đá/di tích, lá rừng úa vàng thưa dần và axit hóa nguồn nước.';
    }
    return 'Hậu quả nghiêm trọng: rừng rụng lá trơ cành khô, công trình đá hư hại nặng, kết cấu thép gỉ sét sâu và hồ nước bị axit hóa.';
  };

  const status = getPhStatus();
  const StatusIcon = status.Icon;

  return (
    <aside
      aria-label="Bảng thông số mưa acid"
      className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 w-[min(350px,calc(100%-24px))] rounded-2xl bg-[#0f172a]/86 border border-white/20 text-slate-100 shadow-[0_14px_38px_rgba(15,23,42,0.36),inset_0_1px_0_rgba(255,255,255,0.18)] transition-all duration-200"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold tracking-tight text-white truncate">
            Hiện tượng Mưa acid
          </h1>
          <p className="text-[11px] text-slate-300 truncate">
            KHTN 8 · Chu trình hình thành &amp; tác hại
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng bảng thông số' : 'Thu gọn bảng thông số'}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{collapsed ? 'Mở rộng' : 'Thu gọn'}</span>
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible Content */}
      {!collapsed && (
        <div className="px-4 pb-3.5 pt-2 border-t border-white/12 space-y-2.5">
          {/* Real-time pH Scale */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${status.colorClass}`}>
                <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{status.label}</span>
              </span>
              <span className="font-mono-tabular text-xs font-bold text-white">
                pH {rainPh.toFixed(1)}
              </span>
            </div>

            <div className="relative h-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 border border-white/20">
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-900 shadow-md transition-all duration-150"
                style={{ left: `${phProgress}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-300">
              <span>6.5 (Sạch)</span>
              <span>5.6</span>
              <span>4.5</span>
              <span>3.5 (Acid mạnh)</span>
            </div>
          </div>

          {/* Concise Chemical Reaction */}
          <div className="rounded-xl bg-slate-900/65 border border-white/12 px-3 py-2 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-sky-300 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                <span>Phản ứng trong đám mây</span>
              </span>
              <span className="inline-flex items-center gap-1 text-cyan-300 font-mono-tabular">
                <Droplets className="w-3 h-3 shrink-0" />
                <span>pH hồ: {lakePh.toFixed(1)}</span>
              </span>
            </div>
            <p className="font-mono-tabular text-[11.5px] sm:text-xs font-semibold text-amber-200 tracking-tight leading-snug">
              SO₂, NO₂ + H₂O (không khí) → H₂SO₄, HNO₃
            </p>
          </div>

          {/* Real-time Impact Summary */}
          <p className="text-[11.5px] leading-relaxed text-slate-200">
            {getImpactSummary()}
          </p>
        </div>
      )}
    </aside>
  );
};
