"use client";

import React, { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { clientErrorMessage } from "@/lib/api/errors";
import { Modal, MODAL_BACKDROP } from "@/components/ui/modal";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { FlyerField } from "./FlyerField";
import { DateTimeInput, toDateTimeLocalValue } from "@/components/ui/DateTimeInput";
import { PETUGAS_NOTE, loadContacts, saveContacts } from "@/lib/whatsapp/petugas-client";
import type { MediaAsset } from "@/types/media";

const FIELD = "mt-1 min-h-11 w-full rounded-xl border border-slate-200 p-3 text-sm text-navy focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy";
const LABEL = "block text-sm font-semibold text-slate-700";
const OPTIONAL = <span className="font-normal text-slate-500"> (opsional)</span>;

interface ContentMutationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Record<string, unknown>, savedId?: string) => Promise<string | void>;
  /** Only staff with konten.kelola see the petugas WhatsApp fields (events only). */
  canManageContacts?: boolean;
  entityType: "announcements" | "events" | "schedules";
  initialData?: Record<string, unknown> | null;
  mediaAssets?: MediaAsset[];
  isSaving: boolean;
}

function getInitialFormData(
  initialData?: Record<string, unknown> | null,
  entityType?: "announcements" | "events" | "schedules"
): Record<string, unknown> {
  if (initialData) {
    if (entityType === "events") {
      return {
        ...initialData,
        venue: (initialData.venue as string) || "Gereja GMAHK Rinegetan",
        cover_asset_id: (initialData.cover_asset_id as string) || "",
        starts_at: toDateTimeLocalValue(initialData.starts_at as string),
        ends_at: toDateTimeLocalValue(initialData.ends_at as string),
      };
    }
    if (entityType === "schedules") {
      return {
        ...initialData,
        location: (initialData.location as string) || "Gereja GMAHK Rinegetan",
      };
    }
    return initialData;
  }
  if (entityType === "announcements") {
    return {
      title: "",
      summary: "",
      body: "",
      status: "draft",
    };
  }
  if (entityType === "events") {
    return {
      title: "",
      summary: "",
      body: "",
      starts_at: "",
      ends_at: "",
      venue: "Gereja GMAHK Rinegetan",
      cover_asset_id: "",
      status: "draft",
    };
  }
  if (entityType === "schedules") {
    return {
      name: "",
      day_of_week: 6,
      start_time: "08:45:00",
      end_time: "10:00:00",
      location: "Gereja GMAHK Rinegetan",
      category: "Ibadah",
      status: "draft",
    };
  }
  return {
    name: "",
    description: "",
    status: "draft",
  };
}

export const ContentMutationDialog: React.FC<ContentMutationDialogProps> = ({
  isOpen,
  onClose,
  onSave,
  entityType,
  initialData,
  mediaAssets = [],
  isSaving,
  canManageContacts = false,
}) => {
  const [formData, setFormData] = useState<Record<string, unknown>>(() =>
    getInitialFormData(initialData, entityType)
  );
  const [error, setError] = useState<string | null>(null);
  const withContacts = entityType === "events" && canManageContacts;
  const editId = typeof initialData?.id === "string" ? initialData.id : null;
  const [contacts, setContacts] = useState<{ name: string; role: string; phone: string }[]>([]);
  // Saving contacts before the existing ones loaded would wipe them, so wait.
  const [contactsReady, setContactsReady] = useState(!editId);
  const [savedId, setSavedId] = useState<string | null>(null);
  useEffect(() => {
    if (!withContacts || !editId) return;
    let live = true;
    loadContacts("events", editId)
      .then((list) => { if (live) { setContacts(list.map(({ name, role, phone }) => ({ name, role, phone }))); setContactsReady(true); } })
      .catch((err) => { if (live) setError(clientErrorMessage(err, "Gagal memuat nomor petugas")); });
    return () => { live = false; };
  }, [withContacts, editId]);

  if (!isOpen) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    let id = savedId ?? editId;
    try {
      // DB checks reject leading/trailing whitespace (btrim), so trim before saving.
      const trimmed = Object.fromEntries(
        Object.entries(formData).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])
      );
      if (trimmed.cover_asset_id === "") {
        trimmed.cover_asset_id = null;
      }
      id = (await onSave(trimmed, savedId ?? undefined)) || id;
      if (id) setSavedId(id);
    } catch (err) {
      setError(clientErrorMessage(err, "Gagal menyimpan konten"));
      return;
    }
    if (withContacts && contactsReady && id) {
      try {
        await saveContacts("events", id, contacts.map((c) => ({ name: c.name.trim(), role: c.role.trim(), phone: c.phone.trim() })).filter((c) => c.phone));
      } catch (err) {
        setError(`Kegiatan sudah tersimpan, tetapi nomor WhatsApp petugas belum: ${clientErrorMessage(err, "Gagal menyimpan nomor petugas")} Tekan Simpan untuk mengulang.`);
        return;
      }
    }
    onClose();
  };
  const setContact = (index: number, patch: Partial<{ name: string; role: string; phone: string }>) =>
    setContacts((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));

  const entityLabels: Record<string, string> = {
    announcements: "Pengumuman",
    events: "Kegiatan",
    schedules: "Jadwal Rutin",
  };

  const isEditing = Boolean(initialData?.id);

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={MODAL_BACKDROP}>
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-2xl bg-white p-5 sm:p-6 pb-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          aria-label="Tutup form"
          className="absolute right-3 top-3 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <h3 className="pr-12 text-lg font-bold text-navy">
          {isEditing ? "Edit" : "Tambah"} {entityLabels[entityType]}
        </h3>

        {error && (
          <div role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Title or Name */}
          <div>
            <label htmlFor="content-title" className={LABEL}>
              {entityType === "schedules" ? "Nama" : "Judul"}
            </label>
            <input
              id="content-title"
              type="text"
              name={entityType === "schedules" ? "name" : "title"}
              value={String(formData.name || formData.title || "")}
              onChange={handleChange}
              required
              className={FIELD}
            />
          </div>

          {entityType === "announcements" && <p className="text-xs text-slate-500">Judul tampil besar di beranda.</p>}

          {/* Schedule specific: day_of_week, times, and location */}
          {entityType === "schedules" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SelectDropdown
                  label="Hari"
                  name="day_of_week"
                  value={Number(formData.day_of_week ?? 6)}
                  onChange={(val) =>
                    setFormData((prev) => ({
                      ...prev,
                      day_of_week: Number(val),
                    }))
                  }
                  options={[
                    { value: 6, label: "Sabat (Sabtu)" },
                    { value: 5, label: "Jumat" },
                    { value: 3, label: "Rabu" },
                    { value: 0, label: "Minggu" },
                    { value: 1, label: "Senin" },
                    { value: 2, label: "Selasa" },
                    { value: 4, label: "Kamis" },
                  ]}
                />
                <DateTimeInput
                  type="time"
                  name="start_time"
                  label="Mulai"
                  badge="WITA"
                  value={String(formData.start_time || "08:45")}
                  onChange={handleChange}
                  required
                />
                <DateTimeInput
                  type="time"
                  name="end_time"
                  label="Selesai (opsional)"
                  badge="WITA"
                  value={String(formData.end_time || "")}
                  onChange={handleChange}
                />
              </div>

              <div>
                <label htmlFor="content-location" className={LABEL}>
                  Lokasi
                </label>
                <input
                  id="content-location"
                  type="text"
                  name="location"
                  value={String(formData.location || "")}
                  onChange={handleChange}
                  placeholder="Contoh: Gereja GMAHK Rinegetan"
                  required
                  className={FIELD}
                />
              </div>
            </>
          )}

          {/* Event specific: dates, venue, and optional cover */}
          {entityType === "events" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <DateTimeInput
                  type="datetime-local"
                  name="starts_at"
                  label="Waktu Mulai"
                  badge="WITA"
                  value={String(formData.starts_at || "")}
                  onChange={handleChange}
                  required
                />
                <DateTimeInput
                  type="datetime-local"
                  name="ends_at"
                  label="Waktu Selesai"
                  badge="WITA"
                  value={String(formData.ends_at || "")}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label htmlFor="content-venue" className={LABEL}>
                  Lokasi / Tempat Kegiatan
                </label>
                <input
                  id="content-venue"
                  type="text"
                  name="venue"
                  value={String(formData.venue || "")}
                  onChange={handleChange}
                  placeholder="Contoh: Gereja GMAHK Rinegetan / Rumah Keluarga Lengkong"
                  required
                  className={FIELD}
                />
              </div>

              <FlyerField
                value={String(formData.cover_asset_id || "")}
                onChange={(assetId) => setFormData((prev) => ({ ...prev, cover_asset_id: assetId }))}
                assets={mediaAssets}
                title={String(formData.title || "")}
                disabled={isSaving}
              />
            </>
          )}

          {/* Summary / Description (schedules have no such column, so the field is not shown) */}
          {entityType !== "schedules" && (
          <div>
            <label htmlFor="content-summary" className={LABEL}>
              Ringkasan
            </label>
            <textarea
              id="content-summary"
              name="summary"
              value={String(formData.summary || "")}
              onChange={handleChange}
              required={entityType === "announcements" || entityType === "events"}
              maxLength={500}
              rows={2}
              className={FIELD}
            />
            <p className="mt-1 text-xs text-slate-500">Tulis 1–2 kalimat untuk kartu di daftar. Maksimal 500 karakter.</p>
          </div>
          )}

          {/* Body for announcements / events */}
          {(entityType === "announcements" || entityType === "events") && (
            <div>
              <label htmlFor="content-body" className={LABEL}>Isi Lengkap{entityType === "events" && OPTIONAL}</label>
              <textarea
                id="content-body"
                name="body"
                value={String(formData.body || "")}
                onChange={handleChange}
                required={entityType === "announcements"}
                rows={4}
                className={FIELD}
              />
              {entityType === "announcements" && <p className="mt-1 text-xs text-slate-500">Tulis seluruh pesan untuk halaman detail. Pisahkan paragraf dengan baris kosong.</p>}
            </div>
          )}

          {entityType === "events" && (
            <label className="flex items-center gap-3 text-sm font-semibold text-navy">
              <input type="checkbox" checked={formData.announce === true}
                onChange={e => setFormData({ ...formData, announce: e.target.checked })} />
              Jadikan pengumuman (tampil di sorotan beranda)
            </label>
          )}
          {entityType === "events" && (
            <label className="flex items-start gap-3 text-sm font-semibold text-navy">
              <input type="checkbox" name="auto_reminder" className="mt-1" checked={formData.auto_reminder === true}
                onChange={e => setFormData({ ...formData, auto_reminder: e.target.checked })} />
              <span>Kirim pengingat otomatis (H-1 pagi)<span className="block text-xs font-normal text-slate-500">Grup dan petugas yang punya nomor menerima pengingat sehari sebelum acara, sekitar pukul 06.00 WITA.</span></span>
            </label>
          )}
          {withContacts && (
            <fieldset className="rounded-2xl border border-slate-200 p-3 sm:p-4">
              <legend className="px-1 text-sm font-bold text-navy">Penanggung jawab / yang bertugas</legend>
              <p className="text-xs text-slate-500">{PETUGAS_NOTE}</p>
              <div className="mt-3 space-y-3">
                {contacts.map((c, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
                      <input aria-label="Nama petugas" value={c.name} onChange={(e) => setContact(index, { name: e.target.value })} maxLength={100} placeholder="Nama" disabled={!contactsReady} className={`${FIELD} !mt-0`} />
                      <input aria-label="Peran petugas" value={c.role} onChange={(e) => setContact(index, { role: e.target.value })} maxLength={80} placeholder="Peran, mis. Ketua panitia" disabled={!contactsReady} className={`${FIELD} !mt-0`} />
                      <input aria-label="No. WhatsApp (opsional)" type="tel" inputMode="tel" autoComplete="off" maxLength={20} value={c.phone} onChange={(e) => setContact(index, { phone: e.target.value })} placeholder="No. WhatsApp (opsional)" disabled={!contactsReady} className={`${FIELD} !mt-0`} />
                    </div>
                    <button type="button" onClick={() => setContacts((prev) => prev.filter((_, i) => i !== index))} aria-label={`Hapus petugas ${c.name || "baru"}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600">
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" disabled={!contactsReady} onClick={() => setContacts((prev) => [...prev, { name: "", role: "", phone: "" }])}
                className="mt-3 flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-navy hover:bg-navy-50 disabled:opacity-50">
                <Plus className="h-4 w-4" aria-hidden="true" /> Tambah petugas
              </button>
            </fieldset>
          )}
          {entityType === "announcements" && (
            <>
              <FlyerField
                value={String(formData.cover_asset_id || "")}
                onChange={(assetId) => setFormData((prev) => ({ ...prev, cover_asset_id: assetId }))}
                assets={mediaAssets}
                title={String(formData.title || "")}
                disabled={isSaving}
              />
              <div>
                <label htmlFor="visible-until" className={LABEL}>Tampil sampai{OPTIONAL}</label>
                <input id="visible-until" name="visible_until" type="date" className={FIELD}
                  value={String(formData.visible_until || "")} onChange={handleChange} />
                <p className="mt-1 text-xs text-slate-500">Kosongkan untuk tampil hingga 30 hari setelah terbit. Tanggal mengikuti WITA.</p>
              </div>
            </>
          )}

          {/* Status Selection */}
          <SelectDropdown
            label={entityType === "announcements" ? "Status" : "Tampilkan di situs?"}
            name="status"
            value={String(formData.status || "draft")}
            onChange={(val) => setFormData((prev) => ({ ...prev, status: val }))}
            options={[
              { value: "draft", label: "Draft (Hanya Staff)", description: "Belum tampak oleh jemaat/publik" },
              { value: "published", label: "Terbit (Publik)", description: "Dapat dilihat oleh semua pengunjung" },
              { value: "archived", label: "Arsip", description: "Disembunyikan dari rute publik aktif" },
            ]}
          />

          {entityType === "announcements" && (
            <>
              <p className="text-xs text-slate-500">Pilih Terbit agar pengumuman dapat dibaca jemaat.</p>
              <div className="rounded-xl bg-navy p-5 text-white [overflow-wrap:anywhere]">
                <p className="font-mono text-xs uppercase tracking-widest text-sabbath-400">Pratinjau sorotan · Pengumuman</p>
                <p className="my-2 font-serif text-3xl italic">{String(formData.title || "Judul pengumuman")}</p>
                <p className="text-xs">{new Date(String(formData.published_at || new Date().toISOString())).toLocaleDateString("id-ID", { timeZone: "Asia/Makassar", dateStyle: "long" })}</p>
              </div>
            </>
          )}

          {/* Stays reachable above the keyboard on phones. */}
          <div className="sticky bottom-0 -mx-5 -mb-8 flex items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3 sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:px-0 sm:pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-11 rounded-xl bg-navy px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-navy/90 disabled:opacity-50"
            >
              {isSaving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
