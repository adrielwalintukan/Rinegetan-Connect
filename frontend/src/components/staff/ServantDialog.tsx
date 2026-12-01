"use client";

import React, { useId, useState } from "react";
import { X } from "lucide-react";
import { Modal, MODAL_BACKDROP } from "@/components/ui/modal";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { clientErrorMessage } from "@/lib/api/errors";
import type { MediaAsset } from "@/types/media";
import { SERVANT_CATEGORIES, type ChurchAssignment, type ChurchPerson, type ServantCategory } from "@/types/church";

const FIELD = "mt-1 min-h-11 w-full rounded-xl border border-slate-200 p-3 text-sm text-navy focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy";
const LABEL = "block text-sm font-semibold text-slate-700";
const OPTIONAL = <span className="font-normal text-slate-500"> (opsional)</span>;
const key = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase();

export interface ServantSave {
  person: { id: string | null; full_name: string; honorific: string; photo_asset_id: string };
  assignment: { id: string | null; term_year: number; category: ServantCategory; unit: string; role: string; position: number; status: string };
}

interface Props {
  isOpen: boolean;
  isSaving: boolean;
  assignment: ChurchAssignment | null;
  people: ChurchPerson[];
  assignments: ChurchAssignment[];
  photos: MediaAsset[];
  defaultYear: number;
  onClose: () => void;
  onSave: (data: ServantSave) => Promise<void>;
}

/** One person with one assignment. Editing the name, honorific or photo changes the person everywhere. */
export function ServantDialog({ isOpen, isSaving, assignment, people, assignments, photos, defaultYear, onClose, onSave }: Props) {
  const listId = useId();
  const person = assignment ? people.find((entry) => entry.id === assignment.person_id) ?? null : null;
  const [form, setForm] = useState(() => ({
    full_name: person?.full_name ?? "",
    honorific: person?.honorific ?? "",
    photo_asset_id: person?.photo_asset_id ?? "",
    term_year: String(assignment?.term_year ?? defaultYear),
    category: (assignment?.category ?? "majelis") as ServantCategory,
    unit: assignment?.unit ?? "",
    role: assignment?.role ?? "Anggota",
    position: String(assignment?.position ?? 0),
    status: assignment?.status ?? "draft",
  }));
  const [error, setError] = useState<string | null>(null);
  if (!isOpen) return null;

  const set = <K extends keyof typeof form>(name: K, value: (typeof form)[K]) => setForm((prev) => ({ ...prev, [name]: value }));
  const needsUnit = form.category === "pimpinan" || form.category === "departemen";
  const match = people.find((entry) => key(entry.full_name) === key(form.full_name));
  const eligiblePhotos = photos.filter((asset) => asset.consent_status === "approved" && asset.status === "published" && !asset.hidden_at);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const year = Number(form.term_year);
    if (!form.full_name.trim()) return setError("Isi nama.");
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return setError("Periode (tahun) tidak valid.");
    if (!form.role.trim()) return setError("Isi jabatan.");
    if (needsUnit && !form.unit.trim()) return setError(form.category === "pimpinan" ? "Isi jabatan pimpinan, misalnya Ketua Jemaat." : "Isi nama departemen.");
    const personId = person?.id ?? match?.id ?? null;
    const unit = needsUnit ? form.unit.trim() : "";
    const duplicate = assignments.find((entry) => entry.id !== assignment?.id && entry.person_id === personId && entry.term_year === year
      && entry.category === form.category && entry.unit === unit && entry.role === form.role.trim());
    if (duplicate) return setError("Penugasan ini sudah ada untuk orang yang sama.");
    try {
      await onSave({
        person: { id: personId, full_name: form.full_name, honorific: form.honorific, photo_asset_id: form.photo_asset_id },
        assignment: { id: assignment?.id ?? null, term_year: year, category: form.category, unit, role: form.role, position: Number(form.position) || 0, status: form.status },
      });
    } catch (err) {
      setError(clientErrorMessage(err, "Gagal menyimpan. Silakan coba lagi."));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={MODAL_BACKDROP} labelledBy="servant-form-title">
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto overflow-x-hidden rounded-2xl bg-white p-5 pb-8 shadow-2xl sm:p-6">
        <button type="button" onClick={onClose} disabled={isSaving} aria-label="Tutup form"
          className="absolute right-3 top-3 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 id="servant-form-title" className="pr-12 text-lg font-bold text-navy">{assignment ? "Edit" : "Tambah"} Pelayan Jemaat</h2>
        {error && <div role="alert" className="mt-3 break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
            <div>
              <label htmlFor="servant-honorific" className={LABEL}>Sapaan{OPTIONAL}</label>
              <input id="servant-honorific" value={form.honorific} onChange={(e) => set("honorific", e.target.value)} maxLength={20} placeholder="Sdr." className={FIELD} />
            </div>
            <div>
              <label htmlFor="servant-name" className={LABEL}>Nama</label>
              <input id="servant-name" list={listId} value={form.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={120} required className={FIELD} />
              <datalist id={listId}>{people.map((entry) => <option key={entry.id} value={entry.full_name} />)}</datalist>
            </div>
          </div>
          {!assignment && match && <p role="status" className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Nama ini sudah ada; penugasan baru ditambahkan untuk orang yang sama.</p>}
          {(assignment || match) && <p className="text-xs text-slate-500">Mengubah nama, sapaan, atau foto berlaku untuk semua penugasan orang ini.</p>}

          <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
            <div>
              <label htmlFor="servant-year" className={LABEL}>Periode</label>
              <input id="servant-year" type="number" inputMode="numeric" min={2000} max={2100} value={form.term_year} onChange={(e) => set("term_year", e.target.value)} required className={FIELD} />
            </div>
            <SelectDropdown label="Kelompok" name="category" value={form.category} onChange={(value) => set("category", value as ServantCategory)} options={SERVANT_CATEGORIES} disabled={isSaving} />
          </div>

          {needsUnit && (
            <div>
              <label htmlFor="servant-unit" className={LABEL}>{form.category === "pimpinan" ? "Jabatan pimpinan" : "Nama departemen"}</label>
              <input id="servant-unit" value={form.unit} onChange={(e) => set("unit", e.target.value)} maxLength={120} required
                placeholder={form.category === "pimpinan" ? "Ketua Jemaat" : "Pria Advent"} className={FIELD} />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
            <div>
              <label htmlFor="servant-role" className={LABEL}>Jabatan</label>
              <input id="servant-role" value={form.role} onChange={(e) => set("role", e.target.value)} maxLength={60} required placeholder="Pemimpin, Wakil, Sekretaris, Anggota" className={FIELD} />
            </div>
            <div>
              <label htmlFor="servant-position" className={LABEL}>Urutan</label>
              <input id="servant-position" type="number" inputMode="numeric" min={0} max={9999} value={form.position} onChange={(e) => set("position", e.target.value)} className={FIELD} />
            </div>
          </div>

          <SelectDropdown label="Foto" name="photo_asset_id" value={form.photo_asset_id} onChange={(value) => set("photo_asset_id", value)} disabled={isSaving}
            placeholder="Tanpa foto (tampil inisial)"
            options={[{ value: "", label: "Tanpa foto (tampil inisial)" }, ...eligiblePhotos.map((asset) => ({ value: asset.id, label: asset.alt_text }))]}
            helperText={eligiblePhotos.length === 0 ? "Belum ada foto Terbit dengan izin. Unggah foto di Media & Galeri, catat izinnya, lalu terbitkan." : "Hanya foto Terbit dengan izin yang bisa dipilih."} />

          <SelectDropdown label="Tampilkan di situs?" name="status" value={form.status} onChange={(value) => set("status", value as ChurchAssignment["status"])}
            options={[
              { value: "draft", label: "Draft (Hanya Staff)", description: "Belum tampak oleh jemaat" },
              { value: "published", label: "Terbit (Publik)", description: "Tampil di halaman Pelayan Jemaat" },
              { value: "archived", label: "Arsip", description: "Disembunyikan dari situs" },
            ]} />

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
