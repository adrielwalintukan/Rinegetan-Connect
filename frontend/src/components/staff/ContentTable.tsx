"use client";

import React, { useState } from "react";
import { Edit, Trash2, CheckCircle2, Archive, RefreshCw, Send } from "lucide-react";
import { GroupPostDialog, type GroupPostSource } from "./GroupPostDialog";
import { ContentStatusBadge } from "./ContentStatusBadge";
import type { ContentStatus } from "@/types/content";
import { isActive } from "@/lib/public/announcements.mjs";
import { can, ENTITY_MODULE } from "@/lib/staff/permissions";

export interface ContentItem {
  id: string;
  title?: string;
  name?: string;
  slug: string;
  source?: "events" | "worship_services";
  kind?: string;
  when?: string;
  status: ContentStatus;
  category?: string;
  summary?: string;
  description?: string;
  start_time?: string;
  end_time?: string | null;
  day_of_week?: number;
  starts_at?: string;
  ends_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

interface ContentTableProps {
  items: ContentItem[];
  permissions: string[];
  entityType: "announcements" | "events" | "schedules";
  onStatusChange: (id: string, newStatus: ContentStatus) => void;
  onRevoke?: (item: ContentItem) => void;
  onEdit: (item: ContentItem) => void;
  onDeletePrompt: (item: ContentItem) => void;
  isLoading?: boolean;
  onNotification?: (type: "success" | "error", message: string) => void;
}

export const ContentTable: React.FC<ContentTableProps> = ({
  items,
  permissions,
  entityType,
  onStatusChange,
  onRevoke,
  onEdit,
  onDeletePrompt,
  isLoading,
  onNotification,
}) => {
  const [posting, setPosting] = useState<GroupPostSource | null>(null);
  const canEdit = can(permissions, `${ENTITY_MODULE[entityType]}.kelola`);
  const canDelete = can(permissions, `${ENTITY_MODULE[entityType]}.hapus`);
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
        <p className="text-sm font-semibold text-navy">Belum ada konten pada tampilan ini</p>
        <p className="mt-1 text-xs text-slate-500">
          Klik tombol tambah di atas untuk membuat konten baru.
        </p>
      </div>
    );
  }

  const getDisplayName = (item: ContentItem) => item.title || item.name || "Tanpa Judul";

  const getSubMeta = (item: ContentItem) => {
    if (entityType === "announcements") return [item.kind || "Pengumuman", item.when].filter(Boolean).join(" · ");
    if (entityType === "schedules") {
      const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabat"];
      const dayName = item.day_of_week !== undefined ? days[item.day_of_week] : "";
      return `${dayName} · ${item.start_time?.slice(0, 5) || ""} WITA`;
    }
    if (entityType === "events" && item.starts_at) {
      return `${item.starts_at.slice(0, 10)} · ${item.category || "Ibadah"}`;
    }
    if (item.category) return item.category;
    return item.updated_at ? `Diperbarui ${new Date(item.updated_at).toLocaleDateString("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", year: "numeric" })}` : "—";
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="md:overflow-x-auto">
        {/* Below md each row renders as a stacked card; same markup, no duplicate list. */}
        <table className="block w-full text-left text-xs md:table">
          <thead className="hidden bg-slate-50 text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 md:table-header-group">
            <tr>
              <th className="px-6 py-3.5">Konten</th>
              <th className="px-6 py-3.5">Detail</th>
              <th className="px-6 py-3.5">Status</th>
              <th className="px-6 py-3.5 text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-slate-100 md:table-row-group">
            {items.map((item) => (
              <tr key={`${item.source || entityType}-${item.id}`} className="block space-y-2 p-4 transition-colors hover:bg-slate-50/70 md:table-row md:space-y-0 md:p-0">
                <td className="block md:table-cell md:px-6 md:py-4">
                  <p className="font-semibold text-slate-900">{getDisplayName(item)}</p>
                </td>
                <td className="block text-slate-600 md:table-cell md:px-6 md:py-4">
                  <span>{getSubMeta(item)}</span>
                </td>
                <td className="block md:table-cell md:px-6 md:py-4">
                  <ContentStatusBadge status={item.status} />
                  {entityType === "announcements" && item.status === "published" && (
                    <span className="ml-2 text-slate-700">{isActive(item) ? "Aktif" : "Kedaluwarsa"}</span>
                  )}
                </td>
                <td className="block pt-1 md:table-cell md:px-6 md:py-4 md:text-right">
                  <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                    {item.source ? (
                      can(permissions, `${ENTITY_MODULE[item.source]}.kelola`) && (
                        <button type="button" disabled={isLoading} className="min-h-11 rounded-xl bg-amber-50 px-3 font-semibold text-amber-900"
                          onClick={() => onRevoke?.(item)}>Cabut dari pengumuman</button>
                      )
                    ) : <>
                    {/* Status lifecycle actions */}
                    {canEdit && item.status === "draft" && (
                      <button
                        type="button"
                        onClick={() => onStatusChange(item.id, "published")}
                        disabled={isLoading}
                        title="Terbitkan ke Publik"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 min-h-11 px-3 text-xs font-semibold md:min-h-0 md:px-2.5 md:py-1 text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Terbitkan</span>
                      </button>
                    )}

                    {(entityType === "announcements" || entityType === "events") && canEdit && item.status === "published" && onNotification && (
                      <button
                        type="button"
                        onClick={() => setPosting({ table: entityType, id: item.id, title: getDisplayName(item) })}
                        disabled={isLoading}
                        aria-label={`Kirim ${getDisplayName(item)} ke grup WhatsApp`}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 min-h-11 px-3 text-xs font-semibold md:min-h-0 md:px-2.5 md:py-1 text-emerald-700 hover:bg-emerald-100"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kirim ke grup</span>
                      </button>
                    )}

                    {canEdit && item.status === "published" && (
                      <button
                        type="button"
                        onClick={() => onStatusChange(item.id, "archived")}
                        disabled={isLoading}
                        title="Arsipkan Konten"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 min-h-11 px-3 text-xs font-semibold md:min-h-0 md:px-2.5 md:py-1 text-slate-600 hover:bg-slate-200"
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Arsipkan</span>
                      </button>
                    )}

                    {canEdit && item.status === "archived" && (
                      <button
                        type="button"
                        onClick={() => onStatusChange(item.id, "draft")}
                        disabled={isLoading}
                        title="Kembalikan ke Draft"
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 min-h-11 px-3 text-xs font-semibold md:min-h-0 md:px-2.5 md:py-1 text-amber-700 hover:bg-amber-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Jadikan Draft</span>
                      </button>
                    )}

                    {/* Edit button */}
                    {canEdit && <button
                      type="button"
                      onClick={() => onEdit(item)}
                      disabled={isLoading}
                      title="Edit Konten"
                      aria-label={`Edit ${getDisplayName(item)}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy md:min-h-0 md:min-w-0 md:p-1.5"
                    >
                      <Edit className="h-4 w-4" aria-hidden="true" />
                    </button>}

                    {/* Permanent delete needs the module's hapus right */}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onDeletePrompt(item)}
                        disabled={isLoading}
                        title="Hapus Permanen"
                        aria-label={`Hapus permanen ${getDisplayName(item)}`}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700 md:min-h-0 md:min-w-0 md:p-1.5"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                    </>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {onNotification && <GroupPostDialog source={posting} onClose={() => setPosting(null)} onNotification={onNotification} />}
    </div>
  );
};
