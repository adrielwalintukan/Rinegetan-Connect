"use client";

import React, { useId } from "react";
import { PAGE_SIZES, pageSlice } from "@/lib/staff/pagination.mjs";

interface PaginationProps {
  total: number;
  page: number;
  size: number;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
}

const btn = "min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-navy hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

export const Pagination: React.FC<PaginationProps> = ({ total, page, size, onPage, onSize }) => {
  const id = useId();
  if (total <= PAGE_SIZES[0]) return null;
  const s = pageSlice(total, page, size);
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600 md:flex-row md:items-center md:justify-between md:px-6">
      <p aria-live="polite">{s.start + 1}–{s.end} dari {total}</p>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="font-semibold">Per halaman</label>
        <select id={id} value={size} onChange={(e) => onSize(Number(e.target.value))}
          className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-navy">
          {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <button type="button" className={btn} disabled={s.page <= 1} onClick={() => onPage(s.page - 1)}>Sebelumnya</button>
        <button type="button" className={btn} disabled={s.page >= s.pages} onClick={() => onPage(s.page + 1)}>Berikutnya</button>
      </div>
    </div>
  );
};
