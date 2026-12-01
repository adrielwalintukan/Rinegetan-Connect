"use client";

import React, { useState } from "react";
import { TriangleAlert, X } from "lucide-react";
import { Modal, MODAL_BACKDROP } from "@/components/ui/modal";
import { clientErrorMessage } from "@/lib/api/errors";
import type { ImportPreview, ImportResult } from "@/lib/church/servant-import-action";
import { SERVANT_CATEGORIES } from "@/types/church";

const FIELD = "mt-1 min-h-11 w-full rounded-xl border border-slate-200 p-3 text-sm text-navy focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy";
const categoryLabel = (value: string) => SERVANT_CATEGORIES.find((entry) => entry.value === value)?.label ?? value;

interface Props {
  isOpen: boolean;
  defaultYear: number;
  onClose: () => void;
  onDone: (result: ImportResult) => void;
}

async function post(dryRun: boolean, termYear: number, text: string) {
  const response = await fetch("/api/staff/servants/import", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ termYear, text, dryRun }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof json.error === "string" ? json.error : "Impor gagal. Silakan coba lagi.");
  return json.data as ImportPreview | ImportResult;
}

/** Paste a roster, review what was understood, then save everything as Draft in one step. */
export function ServantImportDialog({ isOpen, defaultYear, onClose, onDone }: Props) {
  const [text, setText] = useState("");
  const [year, setYear] = useState(String(defaultYear));
  const [preview, setPreview] = useState<{ data: ImportPreview; text: string; year: number } | null>(null);
  const [busy, setBusy] = useState<"preview" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!isOpen) return null;

  const termYear = Number(year);
  const yearValid = Number.isInteger(termYear) && termYear >= 2000 && termYear <= 2100;
  const current = preview && preview.text === text && preview.year === termYear ? preview.data : null;

  const run = async (kind: "preview" | "save") => {
    setBusy(kind); setError(null);
    try {
      const data = await post(kind === "preview", termYear, text);
      if (kind === "preview") setPreview({ data: data as ImportPreview, text, year: termYear });
      else onDone(data as ImportResult);
    } catch (err) {
      setError(clientErrorMessage(err, "Impor gagal. Silakan coba lagi."));
    } finally { setBusy(null); }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={MODAL_BACKDROP} labelledBy="servant-import-title">
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto overflow-x-hidden rounded-2xl bg-white p-5 pb-8 shadow-2xl sm:p-6">
        <button type="button" onClick={onClose} disabled={busy !== null} aria-label="Tutup form"
          className="absolute right-3 top-3 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 id="servant-import-title" className="pr-12 text-lg font-bold text-navy">Impor daftar pelayan jemaat</h2>
        <p className="mt-1 text-sm text-slate-600">
          Tempel daftar dari WhatsApp. Judul bagian ditandai *bintang*, lalu satu nama per baris (<code className="rounded bg-slate-100 px-1">- Nama</code> atau <code className="rounded bg-slate-100 px-1">1. Nama</code>);
          tambahkan <code className="rounded bg-slate-100 px-1">(Wakil)</code> untuk jabatan lain. Semua masuk sebagai Draft dan diterbitkan setelah diperiksa.
        </p>
        {error && <div role="alert" className="mt-3 break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <div className="mt-4 grid gap-3 sm:grid-cols-[8rem_1fr]">
          <div>
            <label htmlFor="servant-import-year" className="block text-sm font-semibold text-slate-700">Periode (tahun)</label>
            <input id="servant-import-year" type="number" inputMode="numeric" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} className={FIELD} />
          </div>
          <div>
            <label htmlFor="servant-import-text" className="block text-sm font-semibold text-slate-700">Teks daftar</label>
            <textarea id="servant-import-text" value={text} onChange={(e) => setText(e.target.value)} rows={9} maxLength={60000}
              placeholder={"*KETUA JEMAAT :*\n1. Sdr. Nama Contoh\n\n*Dept. Pria Advent*\n- Sdr. Nama Contoh\n- Sdr. Nama Lain _(Wakil)_"} className={`${FIELD} font-mono text-xs`} />
          </div>
        </div>

        <div className="mt-3 flex justify-end">
          <button type="button" onClick={() => run("preview")} disabled={busy !== null || !text.trim() || !yearValid}
            className="min-h-11 rounded-xl bg-navy px-4 text-sm font-semibold text-white shadow-sm hover:bg-navy/90 disabled:opacity-50">
            {busy === "preview" ? "Memeriksa..." : "Pratinjau"}
          </button>
        </div>

        {current && (
          <section aria-labelledby="servant-preview-title" className="mt-5 space-y-4 border-t border-slate-100 pt-4">
            <h3 id="servant-preview-title" className="font-bold text-navy">Hasil pratinjau</h3>
            <p className="text-sm text-slate-700">
              <strong>{current.rows.length}</strong> penugasan untuk <strong>{current.people.total}</strong> orang ({current.people.existing} sudah ada, {current.people.total - current.people.existing} baru), periode <strong>{current.termYear}</strong>.
            </p>
            {current.termYearHint && current.termYearHint !== current.termYear && (
              <p role="status" className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Judul teks menyebut tahun {current.termYearHint}, tetapi periode yang dipilih {current.termYear}.
              </p>
            )}
            <ul className="grid gap-2 sm:grid-cols-2">
              {current.summary.map((group) => (
                <li key={`${group.category}|${group.unit}`} className="flex items-baseline justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                  <span className="min-w-0 break-words text-navy"><span className="font-semibold">{categoryLabel(group.category)}</span>{group.unit ? ` · ${group.unit}` : ""}</span>
                  <span className="shrink-0 font-bold tabular-nums text-navy">{group.count}</span>
                </li>
              ))}
            </ul>
            {current.similar.length > 0 && (
              <div role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <p className="flex items-center gap-2 font-semibold"><TriangleAlert className="h-4 w-4" aria-hidden="true" />Ejaan mirip, mungkin orang yang sama</p>
                <p className="mt-1">Sistem menganggapnya dua orang berbeda. Perbaiki ejaan di teks bila sama, lalu pratinjau lagi.</p>
                <ul className="mt-2 list-disc space-y-0.5 pl-5">{current.similar.map(([a, b]) => <li key={`${a}|${b}`}>{a} dan {b}</li>)}</ul>
              </div>
            )}
            {current.issues.length > 0 && (
              <div role="status" className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                <p className="font-semibold text-navy">{current.issues.length} baris dilewati</p>
                <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                  {current.issues.map((issue) => <li key={`${issue.line}-${issue.text}`} className="break-words"><span className="font-mono text-xs text-slate-500">baris {issue.line}</span> {issue.text && <span className="font-medium">“{issue.text}”</span>} {issue.reason}</li>)}
                </ul>
              </div>
            )}
            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th scope="col" className="px-3 py-2">Nama</th><th scope="col" className="px-3 py-2">Bagian</th><th scope="col" className="px-3 py-2">Jabatan</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {current.rows.map((row, index) => (
                    <tr key={index}>
                      <td className="px-3 py-1.5 text-navy">{row.honorific ? `${row.honorific} ` : ""}{row.full_name}{row.existing && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[0.625rem] font-semibold text-slate-600">sudah ada</span>}</td>
                      <td className="px-3 py-1.5 text-slate-700">{categoryLabel(row.category)}{row.unit ? ` · ${row.unit}` : ""}</td>
                      <td className="px-3 py-1.5 text-slate-700">{row.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="sticky bottom-0 -mx-5 -mb-8 mt-4 flex items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3 sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:px-0">
          <button type="button" onClick={onClose} disabled={busy !== null} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">Batal</button>
          <button type="button" onClick={() => run("save")} disabled={busy !== null || !current || current.rows.length === 0}
            className="min-h-11 rounded-xl bg-sabbath px-4 text-sm font-bold text-navy shadow-sm hover:bg-sabbath-400 disabled:opacity-50">
            {busy === "save" ? "Menyimpan..." : "Simpan sebagai Draft"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
