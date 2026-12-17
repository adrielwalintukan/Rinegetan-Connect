"use client";

import React from "react";
import { History } from "lucide-react";
import { DataTable, type Column } from "./DataTable";
import { formatAuditTimestamp, type AuditEntry } from "@/lib/staff/audit";

export type { AuditEntry } from "@/lib/staff/audit";

interface AuditLogViewerProps {
  logs: AuditEntry[];
  error?: string | null;
  className?: string;
}

export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({ logs, error, className }) => {
  if (error) {
    return (
      <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-navy">
        {error}
      </div>
    );
  }
  if (!logs || logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center sm:p-12">
        <History className="h-8 w-8 text-slate-300" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-navy">Belum ada riwayat audit</p>
        <p className="mt-1 text-xs text-slate-500">
          Setiap aktivitas mutasi konten akan dicatat secara otomatis di sini.
        </p>
      </div>
    );
  }

  const getActionBadge = (action: string) => {
    if (action.includes("created")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (action.includes("deleted")) return "bg-red-50 text-red-700 border-red-200";
    if (action.includes("status_changed")) return "bg-amber-50 text-amber-700 border-amber-200";
    return "bg-slate-50 text-navy border-slate-200";
  };
  const actionBadge = (action: string) => (
    <span className={`inline-block max-w-full break-words rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold ${getActionBadge(action)}`}>
      {action}
    </span>
  );
  const details = (log: AuditEntry) => (
    <pre className="whitespace-pre-wrap break-words rounded bg-slate-50 p-2 font-mono text-[0.6875rem] text-slate-700 [overflow-wrap:anywhere]">
      {JSON.stringify(log.changes || {}, null, 1)}
    </pre>
  );
  const actor = (log: AuditEntry) => log.actor_id ? log.actor_id.slice(0, 8) + "..." : "Sistem";

  const columns: Column<AuditEntry>[] = [
    { header: "Waktu (WITA)", cell: (log) => <span className="font-semibold text-navy">{formatAuditTimestamp(log.occurred_at)}</span> },
    { header: "Aksi", cell: (log) => actionBadge(log.action) },
    { header: "Entitas", cell: (log) => <span className="break-words font-medium">{log.entity_type}</span> },
    { header: "Aktor (ID)", cell: (log) => <span className="font-mono text-[0.6875rem] text-slate-500">{actor(log)}</span> },
    { header: "Rincian Perubahan", className: "min-w-0 max-w-xs", cell: details },
  ];

  return (
    <div className={`min-w-0 space-y-3 ${className || ""}`}>
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Linimasa Mutasi Konten (Audit Trail)
      </h3>
      <DataTable rows={logs} rowKey={(log) => log.id} columns={columns} caption="Riwayat audit konten" empty="Belum ada riwayat audit" />
    </div>
  );
};
