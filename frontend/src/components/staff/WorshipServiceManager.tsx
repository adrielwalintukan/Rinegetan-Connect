"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, CheckCircle2, Copy, Send, CopyPlus, Edit3, MapPin, Plus, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { ContentStatusBadge } from "./ContentStatusBadge";
import { DeleteConfirmationDialog } from "./DeleteConfirmationDialog";
import { GroupPostDialog, type GroupPostSource } from "./GroupPostDialog";
import { WorshipServiceDialog, type WorshipDraft } from "./WorshipServiceDialog";
import { clientErrorMessage } from "@/lib/api/errors";
import { witaToday } from "@/lib/staff/dashboard-stats";
import { can } from "@/lib/staff/permissions";
import {
  SERVICE_TYPES, duplicateForNextWeek, filledRoles, formatServiceDate, formatTimeRange, lastStartTime, possibleDuplicates,
  serviceTitle, smallGroupSuggestions, whatsappText, type WorshipService,
} from "@/lib/worship/services";
import type { ContentStatus } from "@/types/content";
import type { MediaAsset } from "@/types/media";

interface Props {
  initialServices: WorshipService[];
  setServices: React.Dispatch<React.SetStateAction<WorshipService[]>>;
  permissions: string[];
  error?: string | null;
  onNotification: (type: "success" | "error", message: string) => void;
  mediaAssets?: MediaAsset[];
}

const action = "flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-50";

async function post(path: string, body: object) {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entityType: "worship_services", ...body }) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Permintaan gagal");
  return json;
}

export function WorshipServiceManager({ initialServices: services, setServices, permissions, error, onNotification, mediaAssets = [] }: Props) {
  const canEdit = can(permissions, "ibadah.kelola");
  const router = useRouter();
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const [type, setType] = useState("all");
  const [editing, setEditing] = useState<WorshipDraft | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<WorshipService | null>(null);
  const [busy, setBusy] = useState(false);
  const [posting, setPosting] = useState<GroupPostSource | null>(null);

  const today = witaToday();
  const duplicates = useMemo(() => possibleDuplicates(services), [services]);
  const defaultTimes = useMemo(() => Object.fromEntries(SERVICE_TYPES.map((entry) => [entry.type, lastStartTime(services, entry.type)])), [services]);
  const visible = services
    .filter((service) => (type === "all" || service.service_type === type) && (when === "upcoming" ? service.service_date >= today : service.service_date < today))
    .sort((a, b) => (when === "upcoming" ? 1 : -1) * `${a.service_date} ${a.start_time}`.localeCompare(`${b.service_date} ${b.start_time}`));

  const run = async <T,>(work: () => Promise<T>, failure: string): Promise<T> => {
    setBusy(true);
    try { const result = await work(); router.refresh(); return result; }
    catch (err) { onNotification("error", clientErrorMessage(err, failure)); throw err; }
    finally { setBusy(false); }
  };

  const save = (data: object, id?: string) => run(async () => {
    const { data: saved } = await post("/api/staff/content/save", { id: id ?? null, data });
    setServices((prev) => (id ? prev.map((item) => (item.id === id ? saved : item)) : [saved, ...prev]));
    onNotification("success", id ? "Jadwal pelayanan diperbarui" : "Jadwal pelayanan ditambahkan");
    return saved.id as string;
  }, "Gagal menyimpan jadwal pelayanan");

  const setStatus = (service: WorshipService, status: ContentStatus) => run(async () => {
    await post("/api/staff/content/status", { id: service.id, status });
    setServices((prev) => prev.map((item) => (item.id === service.id ? { ...item, status } : item)));
    onNotification("success", "Status jadwal diperbarui");
  }, "Gagal memperbarui status").catch(() => {});

  const remove = (reason: string) => run(async () => {
    if (!deleting) return;
    await post("/api/staff/content/delete", { id: deleting.id, reason });
    setServices((prev) => prev.filter((item) => item.id !== deleting.id));
    setDeleting(null);
    onNotification("success", "Jadwal pelayanan dihapus permanen");
  }, "Gagal menghapus jadwal");

  const copy = async (service: WorshipService) => {
    try {
      await navigator.clipboard.writeText(whatsappText(service));
      onNotification("success", "Teks WhatsApp disalin. Tempel di grup WhatsApp jemaat.");
    } catch {
      onNotification("error", "Gagal menyalin. Izinkan akses papan klip di browser lalu coba lagi.");
    }
  };

  const open = (draft: WorshipDraft | null) => { setEditing(draft); setFormOpen(true); };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">Susunan petugas per tanggal. Jadwal yang Terbit tampil di halaman Kegiatan.</p>
        {canEdit && <button type="button" onClick={() => open(null)} className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-white shadow-sm hover:bg-navy/90">
          <Plus className="h-4 w-4" aria-hidden="true" /> Tambah Jadwal
        </button>}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div role="group" aria-label="Saring waktu" className="flex rounded-xl bg-slate-100 p-1">
          {([["upcoming", "Akan datang"], ["past", "Sudah lewat"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={when === value} onClick={() => setWhen(value)}
              className={`min-h-11 flex-1 whitespace-nowrap rounded-lg px-4 text-sm font-semibold sm:flex-none ${when === value ? "bg-white text-navy shadow-sm" : "text-slate-600"}`}>{label}</button>
          ))}
        </div>
        <label className="sr-only" htmlFor="worship-type-filter">Saring jenis ibadah</label>
        <select id="worship-type-filter" value={type} onChange={(e) => setType(e.target.value)}
          className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy sm:ml-auto">
          <option value="all">Semua jenis ibadah</option>
          {SERVICE_TYPES.map((entry) => <option key={entry.type} value={entry.type}>{entry.label}</option>)}
        </select>
      </div>

      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
          {when === "upcoming" ? "Belum ada jadwal pelayanan yang akan datang." : "Belum ada jadwal yang sudah lewat."}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((service) => {
            const people = filledRoles(service);
            const empty = service.roles.length - people.length;
            return (
              <li key={service.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-sabbath-700">{serviceTitle(service)}</p>
                    <h3 className="mt-0.5 font-bold text-navy">{formatServiceDate(service.service_date)} · {formatTimeRange(service)}</h3>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-600">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="break-words">{service.host_family ? `${service.host_family} · ` : ""}{service.location}</span>
                    </p>
                  </div>
                  <ContentStatusBadge status={service.status} />
                </div>
                <p className="mt-2 text-xs text-slate-500">{people.length} peran terisi{empty > 0 ? ` · ${empty} belum terisi` : ""}</p>
                {duplicates.has(service.id) && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-800"><TriangleAlert className="h-4 w-4" aria-hidden="true" />Kemungkinan ganda: ada jadwal lain dengan jenis, tanggal, dan jam yang sama.</p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                  <button type="button" onClick={() => copy(service)} className={`${action} bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}><Copy className="h-4 w-4" aria-hidden="true" />Salin teks WhatsApp</button>
                  {canEdit && <>
                  {service.status === "published" && <button type="button" onClick={() => setPosting({ table: "worship_services", id: service.id, title: `${serviceTitle(service)}, ${formatServiceDate(service.service_date)}` })} className={`${action} bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}><Send className="h-4 w-4" aria-hidden="true" />Kirim ke grup</button>}
                  <button type="button" disabled={busy} onClick={() => open(duplicateForNextWeek(service))} className={`${action} text-navy hover:bg-slate-100`}><CopyPlus className="h-4 w-4" aria-hidden="true" />Duplikat ke minggu berikut</button>
                  <button type="button" disabled={busy} onClick={() => open(service)} className={`${action} text-navy hover:bg-slate-100`}><Edit3 className="h-4 w-4" aria-hidden="true" />Edit</button>
                  {service.status !== "published" && <button type="button" disabled={busy} onClick={() => setStatus(service, "published")} className={`${action} text-emerald-800 hover:bg-emerald-50`}><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Terbitkan</button>}
                  {service.status === "published" && <button type="button" disabled={busy} onClick={() => setStatus(service, "draft")} className={`${action} text-slate-700 hover:bg-slate-100`}><RotateCcw className="h-4 w-4" aria-hidden="true" />Jadikan Draft</button>}
                  {service.status !== "archived" && <button type="button" disabled={busy} onClick={() => setStatus(service, "archived")} className={`${action} text-slate-700 hover:bg-slate-100`}><Archive className="h-4 w-4" aria-hidden="true" />Arsipkan</button>}
                  </>}
                  {can(permissions, "ibadah.hapus") && <button type="button" disabled={busy} onClick={() => setDeleting(service)} aria-label="Hapus jadwal permanen" className={`${action} text-red-600 hover:bg-red-50`}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {formOpen && (
        <WorshipServiceDialog key={editing?.id ?? `new-${editing?.service_date ?? ""}`} isOpen initialData={editing} defaultTimes={defaultTimes} isSaving={busy}
          canManageContacts={canEdit} mediaAssets={mediaAssets} groupSuggestions={smallGroupSuggestions(services)}
          onClose={() => { setFormOpen(false); setEditing(null); }} onSave={save} />
      )}
      <GroupPostDialog source={posting} onClose={() => setPosting(null)} onNotification={onNotification} />
      <DeleteConfirmationDialog isOpen={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={remove}
        itemTitle={deleting ? `${serviceTitle(deleting)}, ${formatServiceDate(deleting.service_date)}` : ""}
        entityName="Jadwal Pelayanan" isDeleting={busy} />
    </div>
  );
}
