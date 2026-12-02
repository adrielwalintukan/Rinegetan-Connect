"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, CheckCircle2, Edit3, FileText, ImageIcon, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { ContentStatusBadge } from "./ContentStatusBadge";
import { DeleteConfirmationDialog } from "./DeleteConfirmationDialog";
import { ServantDialog, type ServantSave } from "./ServantDialog";
import { ServantImportDialog } from "./ServantImportDialog";
import { clientErrorMessage } from "@/lib/api/errors";
import type { ImportResult } from "@/lib/church/servant-import-action";
import { can } from "@/lib/staff/permissions";
import type { ContentStatus } from "@/types/content";
import type { MediaAsset } from "@/types/media";
import { SERVANT_CATEGORIES, type ChurchAssignment, type ChurchPerson } from "@/types/church";

interface Props {
  people: ChurchPerson[];
  assignments: ChurchAssignment[];
  photos: MediaAsset[];
  permissions: string[];
  error?: string | null;
  onNotification: (type: "success" | "error", message: string) => void;
}

const action = "flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-50";
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
const categoryOrder = SERVANT_CATEGORIES.map((entry) => entry.value);

async function post(path: string, body: object) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof json.error === "string" ? json.error : "Permintaan gagal");
  return json;
}
const content = (path: string, entityType: string, body: object) => post(`/api/staff/content/${path}`, { entityType, ...body });

export function ServantManager({ people, assignments, photos, permissions, error, onNotification }: Props) {
  const canEdit = can(permissions, "jemaat.kelola");
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const years = useMemo(() => [...new Set(assignments.map((entry) => entry.term_year))].sort((a, b) => b - a), [assignments]);
  const [year, setYear] = useState<number>(() => years[0] ?? new Date().getFullYear() + 1);
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<ChurchAssignment | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deleting, setDeleting] = useState<ChurchAssignment | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = busy || refreshing;

  const personById = useMemo(() => new Map(people.map((entry) => [entry.id, entry])), [people]);
  const yearRows = assignments.filter((entry) => entry.term_year === year);
  const drafts = yearRows.filter((entry) => entry.status === "draft").length;
  const q = query.trim().toLowerCase();
  const visible = yearRows.filter((entry) => {
    const person = personById.get(entry.person_id);
    return (category === "all" || entry.category === category) && (status === "all" || entry.status === status)
      && (!q || `${person?.full_name ?? ""} ${entry.role} ${entry.unit}`.toLowerCase().includes(q));
  });
  const groups = useMemo(() => {
    const map = new Map<string, ChurchAssignment[]>();
    for (const entry of visible) {
      const id = `${entry.category}|${entry.unit}`;
      map.set(id, [...(map.get(id) ?? []), entry]);
    }
    return [...map.entries()]
      .map(([id, rows]) => ({ id, category: rows[0].category, unit: rows[0].unit, rows: [...rows].sort((a, b) => a.position - b.position || (personById.get(a.person_id)?.full_name ?? "").localeCompare(personById.get(b.person_id)?.full_name ?? "", "id")) }))
      .sort((a, b) => categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category) || a.unit.localeCompare(b.unit, "id"));
  }, [visible, personById]);

  const run = async (work: () => Promise<void>, failure: string) => {
    setBusy(true);
    try { await work(); startRefresh(() => router.refresh()); }
    catch (err) { onNotification("error", clientErrorMessage(err, failure)); throw err; }
    finally { setBusy(false); }
  };

  const save = ({ person, assignment }: ServantSave) => run(async () => {
    const { data: savedPerson } = await content("save", "church_people", {
      id: person.id, data: { full_name: person.full_name, honorific: person.honorific, photo_asset_id: person.photo_asset_id },
    });
    await content("save", "church_assignments", { id: assignment.id, data: { ...assignment, id: undefined, person_id: savedPerson.id } });
    setYear(assignment.term_year);
    setFormOpen(false); setEditing(null);
    onNotification("success", assignment.id ? "Pelayan jemaat diperbarui" : "Pelayan jemaat ditambahkan");
  }, "Gagal menyimpan pelayan jemaat");

  const changeStatus = (entry: ChurchAssignment, next: ContentStatus) => run(async () => {
    await content("status", "church_assignments", { id: entry.id, status: next });
    onNotification("success", "Status diperbarui");
  }, "Gagal memperbarui status").catch(() => {});

  const publishDrafts = () => run(async () => {
    const { data } = await post("/api/staff/servants/status", { termYear: year, from: "draft", to: "published" });
    setConfirmPublish(false);
    onNotification("success", `${data.changed} penugasan periode ${year} diterbitkan`);
  }, "Gagal menerbitkan").catch(() => {});

  const remove = (reason: string) => run(async () => {
    if (!deleting) return;
    await content("delete", "church_assignments", { id: deleting.id, reason });
    setDeleting(null);
    onNotification("success", "Penugasan dihapus permanen");
  }, "Gagal menghapus penugasan");

  const imported = (result: ImportResult) => {
    setImportOpen(false);
    setYear(result.termYear);
    onNotification("success", `Impor selesai: ${result.assignments_created} penugasan baru (Draft), ${result.people_created} orang baru${result.assignments_skipped ? `, ${result.assignments_skipped} sudah ada` : ""}.`);
    startRefresh(() => router.refresh());
  };

  const name = (entry: ChurchAssignment) => {
    const person = personById.get(entry.person_id);
    return person ? `${person.honorific ? `${person.honorific} ` : ""}${person.full_name}` : "(orang tidak ditemukan)";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">Susunan majelis, pimpinan, departemen, diakon, dan diakones per periode.</p>
        <div className="flex shrink-0 flex-wrap gap-2">
          {canEdit && <>
          <button type="button" onClick={() => setImportOpen(true)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-navy/20 bg-white px-4 text-sm font-bold text-navy hover:bg-navy-50">
            <FileText className="h-4 w-4" aria-hidden="true" /> Impor dari teks
          </button>
          <button type="button" onClick={() => { setEditing(null); setFormOpen(true); }} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-white shadow-sm hover:bg-navy/90">
            <Plus className="h-4 w-4" aria-hidden="true" /> Tambah
          </button>
          </>}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-[auto_1fr_1fr_1fr]">
        <div>
          <label htmlFor="servant-year-filter" className="sr-only">Periode</label>
          <select id="servant-year-filter" value={year} onChange={(e) => setYear(Number(e.target.value))} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-navy">
            {(years.includes(year) ? years : [year, ...years]).map((entry) => <option key={entry} value={entry}>Periode {entry}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="servant-category-filter" className="sr-only">Kelompok</label>
          <select id="servant-category-filter" value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy">
            <option value="all">Semua kelompok</option>
            {SERVANT_CATEGORIES.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="servant-status-filter" className="sr-only">Status</label>
          <select id="servant-status-filter" value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy">
            <option value="all">Semua status</option>
            <option value="draft">Draft</option><option value="published">Terbit</option><option value="archived">Arsip</option>
          </select>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <label htmlFor="servant-search" className="sr-only">Cari nama</label>
          <input id="servant-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama…"
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-navy" />
        </div>
      </div>

      {canEdit && drafts > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl bg-sabbath-50 p-3 text-sm text-sabbath-700 sm:flex-row sm:items-center sm:justify-between">
          <p><strong>{drafts}</strong> penugasan periode {year} masih Draft dan belum tampil di situs.</p>
          {confirmPublish ? (
            <span className="flex gap-2">
              <button type="button" onClick={publishDrafts} disabled={saving} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-semibold text-white disabled:opacity-50">Ya, terbitkan {drafts}</button>
              <button type="button" onClick={() => setConfirmPublish(false)} disabled={saving} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700">Batal</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmPublish(true)} disabled={saving} className="min-h-11 rounded-xl border border-sabbath-300 bg-white px-4 text-sm font-semibold text-navy hover:bg-sabbath-100">Terbitkan semua Draft</button>
          )}
        </div>
      )}

      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
      ) : groups.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
          {assignments.length === 0 ? "Belum ada pelayan jemaat. Gunakan Impor dari teks untuk menempel daftar, atau Tambah satu per satu." : `Tidak ada penugasan yang cocok untuk periode ${year}.`}
        </p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.id} aria-labelledby={`servant-group-${group.id}`} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <h3 id={`servant-group-${group.id}`} className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-navy">
                {SERVANT_CATEGORIES.find((entry) => entry.value === group.category)?.label}{group.unit ? ` · ${group.unit}` : ""}
                <span className="ml-2 font-normal text-slate-500">{group.rows.length} orang</span>
              </h3>
              <ul className="divide-y divide-slate-100">
                {group.rows.map((entry) => {
                  const person = personById.get(entry.person_id);
                  return (
                    <li key={entry.id} className="flex flex-col gap-2 px-4 py-3 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">{initials(person?.full_name ?? "?")}</span>
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-navy">{name(entry)}</p>
                          <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                            <span>{entry.role}</span>
                            {person?.photo_asset_id && <span className="inline-flex items-center gap-1 text-emerald-700"><ImageIcon className="h-3 w-3" aria-hidden="true" />foto</span>}
                          </p>
                        </div>
                        <span className="ml-auto lg:ml-2"><ContentStatusBadge status={entry.status} /></span>
                      </div>
                      <div className="flex flex-wrap gap-1 lg:justify-end">
                        {canEdit && entry.status !== "published" && <button type="button" disabled={saving} onClick={() => changeStatus(entry, "published")} className={`${action} text-emerald-700 hover:bg-emerald-50`}><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Terbitkan</button>}
                        {canEdit && entry.status === "published" && <button type="button" disabled={saving} onClick={() => changeStatus(entry, "draft")} className={`${action} text-slate-600 hover:bg-slate-50`}><RotateCcw className="h-4 w-4" aria-hidden="true" />Draft</button>}
                        {canEdit && entry.status !== "archived" && <button type="button" disabled={saving} onClick={() => changeStatus(entry, "archived")} className={`${action} text-slate-600 hover:bg-slate-50`}><Archive className="h-4 w-4" aria-hidden="true" />Arsipkan</button>}
                        {canEdit && <button type="button" disabled={saving} onClick={() => { setEditing(entry); setFormOpen(true); }} className={`${action} text-navy hover:bg-navy-50`}><Edit3 className="h-4 w-4" aria-hidden="true" />Edit</button>}
                        {can(permissions, "jemaat.hapus") && <button type="button" disabled={saving} onClick={() => setDeleting(entry)} aria-label={`Hapus ${name(entry)}`} className={`${action} text-red-600 hover:bg-red-50`}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {formOpen && (
        <ServantDialog key={editing?.id ?? "new"} isOpen={formOpen} isSaving={saving} assignment={editing} people={people} assignments={assignments} photos={photos} defaultYear={year}
          onClose={() => { setFormOpen(false); setEditing(null); }} onSave={save} />
      )}
      {importOpen && <ServantImportDialog isOpen={importOpen} defaultYear={year} onClose={() => setImportOpen(false)} onDone={imported} />}
      <DeleteConfirmationDialog isOpen={deleting !== null} isDeleting={saving} entityName="Penugasan" itemTitle={deleting ? name(deleting) : ""}
        onClose={() => setDeleting(null)} onConfirm={remove} />
    </div>
  );
}
