'use client';

import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export function paginateItems(items = [], currentPage = 1, pageSize = 10) {
  const safeList = Array.isArray(items) ? items : [];
  const safeSize = Math.max(1, Number(pageSize) || 10);
  const totalPages = Math.max(1, Math.ceil(safeList.length / safeSize));
  const safePage = Math.min(Math.max(1, Number(currentPage) || 1), totalPages);
  const startIndex = (safePage - 1) * safeSize;
  const paginated = safeList.slice(startIndex, startIndex + safeSize);
  return {
    items: paginated,
    currentPage: safePage,
    totalPages,
    totalItems: safeList.length,
    startItem: safeList.length === 0 ? 0 : startIndex + 1,
    endItem: Math.min(startIndex + safeSize, safeList.length),
  };
}

export default function Pagination({
  totalItems = 0,
  currentPage = 1,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  itemLabel = 'items',
  className = '',
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    if (safePage > 3) pages.push('ellipsis-left');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let p = start; p <= end; p += 1) pages.push(p);
    if (safePage < totalPages - 2) pages.push('ellipsis-right');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  if (totalItems === 0) return null;

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-slate-50/80 border-t border-slate-200/80 text-[12px] text-slate-600 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          Showing <strong className="text-slate-800">{startItem}</strong>–
          <strong className="text-slate-800">{endItem}</strong> of{' '}
          <strong className="text-slate-800">{totalItems}</strong> {itemLabel}
        </span>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500">
            <span>Rows:</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                if (onPageChange) onPageChange(1);
              }}
              className="px-2 py-1 bg-white border border-slate-200 rounded text-[11.5px] font-semibold text-slate-700 focus:border-[#1A6EC4] outline-none cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={safePage <= 1}
            aria-label="First page"
            className="w-7 h-7 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition active:scale-95"
          >
            <ChevronsLeft size={13} />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(safePage - 1)}
            disabled={safePage <= 1}
            aria-label="Previous page"
            className="w-7 h-7 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition active:scale-95"
          >
            <ChevronLeft size={13} />
          </button>

          {pageNumbers.map((entry) =>
            typeof entry === 'string' ? (
              <span key={entry} className="px-1.5 text-slate-400 select-none">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                aria-current={entry === safePage ? 'page' : undefined}
                className={`min-w-[28px] h-7 px-2 rounded text-[11.5px] font-semibold tabular-nums transition cursor-pointer active:scale-95 ${
                  entry === safePage
                    ? 'bg-[#0A4A8F] text-white border border-[#0A4A8F] shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-[#F0F7FF] hover:text-[#0A4A8F]'
                }`}
              >
                {entry}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onPageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            aria-label="Next page"
            className="w-7 h-7 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition active:scale-95"
          >
            <ChevronRight size={13} />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            disabled={safePage >= totalPages}
            aria-label="Last page"
            className="w-7 h-7 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition active:scale-95"
          >
            <ChevronsRight size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
