'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { CAMPUS_GRID_THEME } from '../styles/campusGridTheme';

/**
 * CampusGrid Top 4-column KPI / Feature Cards
 * - variant: 'teal' | 'coral' | 'royal' | 'amber'
 */
export const KpiGradientCard = ({
  variant = 'teal',
  title,
  value,
  subtitle,
  description,
  icon: Icon,
  chartPoints,
  onClick,
  children,
}) => {
  const variantStyles = CAMPUS_GRID_THEME.kpiGradients;

  return (
    <div
      onClick={onClick}
      className={`${variantStyles[variant] || variantStyles.teal} rounded-md p-4 md:p-5 text-white shadow-sm relative overflow-hidden min-h-[144px] flex flex-col justify-between transition-transform duration-200 ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : ''
      }`}
    >
      {Icon && (
        <div className="absolute -right-2 -bottom-2 text-white/15 pointer-events-none">
          <Icon size={82} strokeWidth={1.5} />
        </div>
      )}

      {variant === 'royal' && description ? (
        <div className="relative z-10 my-auto">
          <h3 className="text-[16px] md:text-[17px] font-bold tracking-wide uppercase leading-snug">
            {title}
          </h3>
          {description && (
            <p className="mt-1.5 text-[12px] leading-relaxed text-white/90 line-clamp-3">
              {description}
            </p>
          )}
          {subtitle && (
            <p className="mt-2 text-[11px] font-medium text-white/80">{subtitle}</p>
          )}
        </div>
      ) : variant === 'amber' && chartPoints ? (
        <div className="relative z-10 flex flex-col h-full justify-between">
          <div className="text-[14.5px] font-semibold text-white text-center">
            {title}
          </div>
          <MiniTrendSvg points={chartPoints} />
        </div>
      ) : (
        <div className="relative z-10 flex flex-col h-full justify-between">
          <div className="text-[14.5px] font-medium text-white/95">{title}</div>
          <div>
            {value !== undefined && value !== null && (
              <div className="text-[22px] md:text-[24px] font-bold leading-tight tracking-tight mt-1">
                {value}
              </div>
            )}
            {subtitle && (
              <div className="text-[11.5px] text-white/90 mt-1 truncate">{subtitle}</div>
            )}
          </div>
        </div>
      )}

      {children}
    </div>
  );
};

const MiniTrendSvg = ({ points = [7.6, 8.1, 7.8, 8.4] }) => {
  const safePoints = points.length >= 2 ? points.slice(0, 4) : [7, 8, 7.5, 8.2];
  const coords = safePoints.map((val, idx) => {
    const clamped = Math.max(0, Math.min(10, Number(val) || 0));
    const x = 28 + idx * 52;
    const y = 74 - (clamped / 10) * 62;
    return { x, y, label: idx + 1 };
  });
  const pathD = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <svg viewBox="0 0 210 88" className="w-full h-[88px] mt-1 overflow-visible">
      {[0, 2, 4, 6, 8, 10].map((tick) => {
        const y = 74 - (tick / 10) * 62;
        return (
          <g key={tick}>
            <line
              x1="20"
              y1={y}
              x2="196"
              y2={y}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="0.8"
            />
            <text
              x="14"
              y={y + 3}
              textAnchor="end"
              fill="rgba(255,255,255,0.9)"
              fontSize="8"
              fontWeight="500"
            >
              {tick}
            </text>
          </g>
        );
      })}
      <path d={pathD} fill="none" stroke="#E53935" strokeWidth="1.8" />
      {coords.map((p, idx) => (
        <g key={idx}>
          <circle cx={p.x} cy={p.y} r="4.2" fill="#1E88E5" />
          <text
            x={p.x}
            y="85"
            textAnchor="middle"
            fill="rgba(255,255,255,0.95)"
            fontSize="8.5"
            fontWeight="500"
          >
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
};

/**
 * Clean flat white content panel with soft grey header bar matching image.png
 */
export const DashboardPanel = ({ title, rightSlot, children, className = '' }) => (
  <section
    className={`bg-white rounded-md border border-slate-200/90 shadow-xs overflow-hidden flex flex-col ${className}`}
  >
    <div
      className={`bg-gradient-to-b from-slate-50 to-slate-100/80 px-4 md:px-5 py-2.5 flex items-center justify-between gap-3 ${
        children ? 'border-b border-slate-200/80' : ''
      }`}
    >
      <h2 className="text-[15.5px] font-semibold text-slate-800 tracking-tight truncate">
        {title}
      </h2>
      {rightSlot && <div className="shrink-0 flex items-center gap-2">{rightSlot}</div>}
    </div>
    {children && <div className="p-4 md:p-5 flex-1">{children}</div>}
  </section>
);

/**
 * Date switcher toolbar (< > [calendar]  December 14, 2026)
 */
export const DateNavigatorBar = ({ date = new Date(), onPrev, onNext, onToday }) => {
  const formatted = date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onPrev}
          className="w-8 h-8 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#1A6EC4] flex items-center justify-center transition cursor-pointer"
          aria-label="Previous Day"
        >
          <ChevronLeft size={15} />
        </button>
        <button
          type="button"
          onClick={onNext}
          className="w-8 h-8 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#1A6EC4] flex items-center justify-center transition cursor-pointer"
          aria-label="Next Day"
        >
          <ChevronRight size={15} />
        </button>
        <button
          type="button"
          onClick={onToday}
          className="w-8 h-8 ml-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#1A6EC4] flex items-center justify-center transition cursor-pointer"
          title="Jump to Today"
          aria-label="Today"
        >
          <Calendar size={14} />
        </button>
      </div>
      <span className="text-[14.5px] font-medium text-slate-800">{formatted}</span>
    </div>
  );
};

/**
 * Clean progress bar row for Attendance / Occupancy / Syllabus / Readiness panels
 */
export const ProgressBarRow = ({ label, sublabel, value = 0, suffix = '%' }) => {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <span className="font-medium text-slate-700 truncate">
          {label}
          {sublabel && (
            <span className="text-[11px] text-slate-400 font-normal ml-1.5">
              ({sublabel})
            </span>
          )}
        </span>
        <span className="font-medium text-slate-700 tabular-nums shrink-0">
          {pct}
          {suffix}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#26C6AC] to-[#1976D2] transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
