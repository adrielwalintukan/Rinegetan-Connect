"use client";

import React, { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Modal, MODAL_BACKDROP } from "@/components/ui/modal";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { DateTimeInput } from "@/components/ui/DateTimeInput";
import { clientErrorMessage } from "@/lib/api/errors";
import { PETUGAS_NOTE, contactKey, loadContacts, saveContacts } from "@/lib/whatsapp/petugas-client";
import type { MediaAsset } from "@/types/media";
import { FlyerField } from "./FlyerField";
import { SERVICE_TYPES, formatServiceDate, normalizeWorshipForm, serviceTitle, serviceType, templateRoles, weekdayWarning, type WorshipService } from "@/lib/worship/services";

const FIELD = "mt-1 min-h-11 w-full rounded-xl border border-slate-200 p-3 text-sm text-navy focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy";
const LABEL = "block text-sm font-semibold text-slate-700";
const OPTIONAL = <span className="font-normal text-slate-500"> (opsional)</span>;
const CHURCH = "Gereja GMAHK Rinegetan";

/** In the form, names are one per line in a textarea. */
interface RoleRow { section?: string; role: string; names: string; custom?: boolean }

export type WorshipDraft = Omit<WorshipService, "id" | "status"> & { id?: string; status: WorshipService["status"] };

interface Props {
  isOpen: boolean;
  initialData: WorshipDraft | null;
  defaultTimes: Record<string, string>;
  isSaving: boolean;
  onClose: () => void;
  onSave: (data: ReturnType<typeof normalizeWorshipForm>, id?: string) => Promise<string | void>;
  /** Only staff with ibadah.kelola see the WhatsApp number fields. */
  canManageContacts?: boolean;
  mediaAssets?: MediaAsset[];
  /** Kelompok Kecil names to suggest while typing. */
  groupSuggestions?: string[];
}

const toRows = (roles: WorshipService["roles"]): RoleRow[] => roles.map((role) => ({ ...role, names: role.names.join("\n") }));

export function WorshipServiceDialog({ isOpen, initialData, defaultTimes, isSaving, onClose, onSave, mediaAssets = [], groupSuggestions = [], canManageContacts = false }: Props) {
  const [form, setForm] = useState(() => {
    const type = initialData?.service_type ?? "sabat";
    return {
      service_type: type,
      service_date: initialData?.service_date ?? "",
      start_time: initialData?.start_time?.slice(0, 5) || defaultTimes[type] || "",
      end_time: initialData?.end_time?.slice(0, 5) ?? "",
      location: initialData?.location ?? (serviceType(type).home ? "" : CHURCH),
      host_family: initialData?.host_family ?? "",
      small_group: initialData?.small_group ?? "",
      flyer_asset_id: initialData?.flyer_asset_id ?? "",
      notes: initialData?.notes ?? "",
      status: initialData?.status ?? "draft",
      announce: initialData?.announce ?? false,
      auto_reminder: initialData?.auto_reminder ?? false,
    };
  });
  const [rows, setRows] = useState<RoleRow[]>(() => toRows(initialData?.roles ?? templateRoles(form.service_type)));
  const [error, setError] = useState<string | null>(null);
  const isEditing = Boolean(initialData?.id);
  // Phones are keyed by role + name. Saving contacts before the existing ones loaded would wipe them, so wait.
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [contactsReady, setContactsReady] = useState(!isEditing);
  const [savedId, setSavedId] = useState<string | null>(null);
  const editId = initialData?.id;
  useEffect(() => {
    if (!canManageContacts || !editId) return;
    let live = true;
    loadContacts("worship_services", editId)
      .then((list) => { if (live) { setPhones(Object.fromEntries(list.map((c) => [contactKey(c.role, c.name), c.phone]))); setContactsReady(true); } })
      .catch((err) => { if (live) setError(clientErrorMessage(err, "Gagal memuat nomor petugas")); });
    return () => { live = false; };
  }, [canManageContacts, editId]);
  if (!isOpen) return null;

  const info = serviceType(form.service_type);
  const set = (name: string, value: string) => setForm((prev) => ({ ...prev, [name]: value }));
  const change = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(event.target.name, event.target.value);

  const changeType = (type: string) => {
    const nextHome = Boolean(serviceType(type).home);
    setForm((prev) => ({
      ...prev,
      service_type: type,
      start_time: prev.start_time || defaultTimes[type] || "",
      location: prev.location === CHURCH && nextHome ? "" : prev.location || (nextHome ? "" : CHURCH),
    }));
    // Switching type swaps the roster template only while nobody has been filled in yet.
    if (rows.every((row) => !row.names.trim())) setRows(toRows(templateRoles(type)));
  };
  const updateRow = (index: number, patch: Partial<RoleRow>) => setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    // DateTimeInput is a custom picker backed by a hidden input, so the browser does not enforce "required".
    if (!form.service_date) { setError("Pilih tanggal ibadah."); return; }
    if (!form.start_time) { setError("Isi jam mulai."); return; }
    let id = savedId ?? initialData?.id ?? null;
    {
      try {
        const result = await onSave(normalizeWorshipForm({ ...form, roles: rows.map((row) => ({ ...row, names: row.names.split("\n") })) }), id ?? undefined);
        id = result || id;
        if (id) setSavedId(id);
      } catch (err) {
        setError(clientErrorMessage(err, "Gagal menyimpan jadwal pelayanan"));
        return;
      }
    }
    if (canManageContacts && contactsReady && id) {
      const contacts = rows.flatMap((row) => row.names.split("\n").map((name) => name.trim()).filter(Boolean)
        .map((name) => ({ role: row.role.trim(), name, phone: (phones[contactKey(row.role, name)] ?? "").trim() })))
        .filter((c) => c.phone);
      try {
        await saveContacts("worship_services", id, contacts);
      } catch (err) {
        setError(`Jadwal sudah tersimpan, tetapi nomor WhatsApp petugas belum: ${clientErrorMessage(err, "Gagal menyimpan nomor petugas")} Tekan Simpan untuk mengulang.`);
        return;
      }
    }
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={MODAL_BACKDROP} labelledBy="worship-form-title">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto overflow-x-hidden rounded-2xl bg-white p-5 pb-8 shadow-2xl sm:p-6">
        <button type="button" onClick={onClose} disabled={isSaving} aria-label="Tutup form"
          className="absolute right-3 top-3 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 id="worship-form-title" className="pr-12 text-lg font-bold text-navy">{isEditing ? "Edit" : "Tambah"} Jadwal Pelayanan</h2>
        {error && <div role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <form onSubmit={submit} className="mt-4 space-y-4">
          <SelectDropdown label="Jenis ibadah" name="service_type" value={form.service_type} onChange={changeType}
            options={SERVICE_TYPES.map((entry) => ({ value: entry.type, label: entry.label }))} disabled={isSaving} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <DateTimeInput type="date" name="service_date" label="Tanggal" badge="" placeholder="Pilih tanggal" value={form.service_date} onChange={change} required
              helperText={form.service_date ? formatServiceDate(form.service_date) : undefined} />
            <DateTimeInput type="time" name="start_time" label="Jam mulai" badge="WITA" value={form.start_time} onChange={change} required />
            <DateTimeInput type="time" name="end_time" label="Jam selesai (opsional)" badge="WITA" value={form.end_time} onChange={change} />
          </div>

          {form.service_type === "kelompok_kecil" && (
            <div>
              <label htmlFor="worship-group" className={LABEL}>Kelompok{OPTIONAL}</label>
              <input id="worship-group" name="small_group" aria-label="Kelompok Kecil" list="worship-group-list" value={form.small_group} onChange={change}
                maxLength={60} autoComplete="off" placeholder="Ketik atau pilih, mis. Israel" className={FIELD} />
              <datalist id="worship-group-list">
                {groupSuggestions.map((name) => <option key={name} value={name} />)}
              </datalist>
              <p className="mt-1 text-xs text-slate-500">Kelompok baru cukup diketik; namanya akan muncul sebagai pilihan berikutnya.</p>
            </div>
          )}

          {weekdayWarning(form.service_type, form.service_date) && (
            <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{weekdayWarning(form.service_type, form.service_date)}</p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="worship-host" className={LABEL}>Atas nama keluarga{OPTIONAL}</label>
              <input id="worship-host" name="host_family" value={form.host_family} onChange={change} maxLength={200} placeholder="Contoh: Kel. Contoh" className={FIELD} />
            </div>
            <div>
              <label htmlFor="worship-location" className={LABEL}>{info.home ? "Di rumah" : "Tempat"}</label>
              <input id="worship-location" name="location" value={form.location} onChange={change} required maxLength={200}
                placeholder={info.home ? "Contoh: Rumah Kel. Contoh" : CHURCH} className={FIELD} />
            </div>
          </div>

          <FlyerField value={form.flyer_asset_id} onChange={(assetId) => set("flyer_asset_id", assetId)} assets={mediaAssets}
            title={`${serviceTitle(form)} ${form.service_date}`} disabled={isSaving} />

          <fieldset className="rounded-2xl border border-slate-200 p-3 sm:p-4">
            <legend className="px-1 text-sm font-bold text-navy">Petugas</legend>
            <p className="text-xs text-slate-500">Kosongkan bila belum ada. Untuk beberapa orang, tulis satu nama per baris.</p>
            {canManageContacts && <p className="mt-1 text-xs text-slate-500">{PETUGAS_NOTE}</p>}
            <div className="mt-3 space-y-3">
              {rows.map((row, index) => {
                const header = row.section && row.section !== rows[index - 1]?.section ? row.section : null;
                const id = `worship-role-${index}`;
                return (
                  <div key={index}>
                    {header && <p className="mb-2 mt-4 text-xs font-bold uppercase tracking-wider text-sabbath-700 first:mt-0">{header}</p>}
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        {row.custom ? (
                          <input aria-label="Nama peran" value={row.role} onChange={(e) => updateRow(index, { role: e.target.value })} maxLength={80}
                            placeholder="Nama peran, mis. Doa Tutup" className={`${FIELD} !mt-0 font-semibold`} />
                        ) : (
                          <label htmlFor={id} className="block text-sm font-medium text-slate-700">{row.role}</label>
                        )}
                        <textarea id={id} aria-label={row.custom ? "Nama petugas" : undefined} value={row.names} rows={Math.max(1, row.names.split("\n").length)}
                          onChange={(e) => updateRow(index, { names: e.target.value })} placeholder="Nama petugas" className={`${FIELD} resize-none`} />
                        {canManageContacts && row.names.split("\n").map((name) => name.trim()).filter(Boolean).map((name, n) => (
                          <label key={`${n}-${name}`} className="mt-2 block text-xs font-medium text-slate-600">
                            No. WhatsApp {name} (opsional)
                            <input type="tel" inputMode="tel" autoComplete="off" maxLength={20} placeholder="08xx xxxx xxxx" disabled={!contactsReady}
                              value={phones[contactKey(row.role, name)] ?? ""}
                              onChange={(e) => setPhones((prev) => ({ ...prev, [contactKey(row.role, name)]: e.target.value }))} className={FIELD} />
                          </label>
                        ))}
                      </div>
                      <button type="button" onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))} aria-label={`Hapus peran ${row.role || "baru"}`}
                        className="mt-6 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600">
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button type="button" onClick={() => setRows((prev) => [...prev, { role: "", names: "", custom: true }])}
              className="mt-3 flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-navy hover:bg-navy-50">
              <Plus className="h-4 w-4" aria-hidden="true" /> Tambah petugas lain
            </button>
          </fieldset>

          <div>
            <label htmlFor="worship-notes" className={LABEL}>Keterangan{OPTIONAL}</label>
            <textarea id="worship-notes" name="notes" value={form.notes} onChange={change} rows={2} maxLength={1000} className={FIELD} />
          </div>

          <SelectDropdown label="Tampilkan di situs?" name="status" value={form.status} onChange={(value) => set("status", value)}
            options={[
              { value: "draft", label: "Draft (Hanya Staff)", description: "Belum tampak oleh jemaat" },
              { value: "published", label: "Terbit (Publik)", description: "Tampil di halaman Kegiatan" },
              { value: "archived", label: "Arsip", description: "Disembunyikan dari situs" },
            ]} />

          <label className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
            <input type="checkbox" name="announce" checked={form.announce} onChange={(e) => setForm((prev) => ({ ...prev, announce: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-navy" />
            <span><span className="font-semibold text-navy">Jadikan pengumuman (tampil di sorotan beranda)</span><span className="block text-xs text-slate-500">Jadwal Terbit tampil hingga hari ibadah berakhir.</span></span>
          </label>

          <label className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
            <input type="checkbox" name="auto_reminder" checked={form.auto_reminder} onChange={(e) => setForm((prev) => ({ ...prev, auto_reminder: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-navy" />
            <span><span className="font-semibold text-navy">Kirim pengingat otomatis (H-1 pagi)</span><span className="block text-xs text-slate-500">Grup dan petugas yang punya nomor menerima pengingat sehari sebelum acara, sekitar pukul 06.00 WITA.</span></span>
          </label>

          <div className="sticky bottom-0 -mx-5 -mb-8 flex items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3 sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:px-0">
            <button type="button" onClick={onClose} disabled={isSaving} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">Batal</button>
            <button type="submit" disabled={isSaving} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-semibold text-white shadow-sm hover:bg-navy/90 disabled:opacity-50">
              {isSaving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
