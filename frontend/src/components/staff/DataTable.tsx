"use client";

import React, { useState, type ReactNode } from "react";
import { Pagination } from "./Pagination";
import { PAGE_SIZES, pageSlice } from "@/lib/staff/pagination.mjs";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  className?: string;
}

interface DataTableProps<T> {
  rows: T[];
  rowKey: (row: T) => string;
  columns: Column<T>[];
  empty: ReactNode;
  caption: string;
  /** Page goes back to 1 only when this changes (e.g. filter or search), not when rows change. */
  resetKey?: string;
}

export function DataTable<T>({ rows, rowKey, columns, empty, caption, resetKey }: DataTableProps<T>) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(PAGE_SIZES[0]);
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) { setSeenKey(resetKey); setPage(1); }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        {empty}
      </div>
    );
  }

  const s = pageSlice(rows.length, page, size);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="md:overflow-x-auto">
        {/* Below md each row renders as a stacked card; same markup, no duplicate list. */}
        <table className="block w-full text-left text-xs md:table md:min-w-[56rem]">
          <caption className="sr-only">{caption}</caption>
          <thead className="hidden bg-slate-50 text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 md:table-header-group">
            <tr>
              {columns.map((c) => (
                <th key={c.header} scope="col" className={`whitespace-nowrap px-6 py-3.5 ${c.align === "right" ? "text-right" : ""}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="block divide-y divide-slate-100 md:table-row-group">
            {rows.slice(s.start, s.end).map((row) => (
              <tr key={rowKey(row)} className="block space-y-2 p-4 transition-colors hover:bg-slate-50/70 md:table-row md:space-y-0 md:p-0">
                {columns.map((c) => (
                  <td key={c.header} data-label={c.header}
                    className={`block text-slate-700 [&_button]:whitespace-nowrap md:table-cell md:px-6 md:py-4 ${c.align === "right" ? "md:text-right" : ""} ${c.className ?? ""}`}>
                    <span className="mb-0.5 block text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 md:hidden">{c.header}</span>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination total={rows.length} page={s.page} size={size}
        onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />
    </div>
  );
}
