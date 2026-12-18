"use client";

import React, { useEffect, useState } from "react";
import { Send, X } from "lucide-react";
import { clientErrorMessage } from "@/lib/api/errors";
import { Modal, MODAL_BACKDROP } from "@/components/ui/modal";

export interface GroupPostSource {
  table: "announcements" | "worship_services" | "events";
  id: string;
  title: string;
}

interface PetugasPreview {
  phone_masked: string;
  name: string;
  roles: string[];
  contactIds: string[];
}

interface Preview {
  preview: string;
  reminderPreview: string;
  petugas?: PetugasPreview[];
  hasImage: boolean;
  last: { created_at: string; sent_by_name: string | null } | null;
  autoReminder?: { date: string } | null;
}

interface Props {
  source: GroupPostSource | null;
  onClose: () => void;
  onNotification: (type: "success" | "error", message: string) => void;
  /** Test seam: shows this preview and skips the request when given. */
  initialData?: Preview | null;
}

const query = (s: GroupPostSource) => `source_table=${s.table}&source_id=${encodeURIComponent(s.id)}`;

/** Shows the exact WhatsApp text (and whether a flyer goes along) before staff send it to the congregation group. */
export function GroupPostDialog(props: Props) {
  const { source } = props;
  // Keyed by item so each open starts with fresh state instead of resetting it inside an effect.
  return source ? <GroupPostBody key={`${source.table}:${source.id}`} {...props} source={source} /> : null;
}

function GroupPostBody({ source, onClose, onNotification, initialData = null }: Props & { source: GroupPostSource }) {
  const [data, setData] = useState<Preview | null>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Everyone is ticked by default; only the unticked ids are remembered.
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  // null = follow the default: reminder when this content was already sent once.
  const [picked, setPicked] = useState<"biasa" | "pengingat" | null>(null);
  const mode = picked ?? (data?.last ? "pengingat" : "biasa");

  useEffect(() => {
    if (initialData) return;
    let live = true;
    fetch(`/api/staff/whatsapp/group-post?${query(source)}`)
      .then(async (res) => { const json = await res.json().catch(() => ({})); if (!res.ok) throw new Error(json.error); return json; })
      .then((json) => { if (live) setData(json); })
      .catch((err) => { if (live) setError(clientErrorMessage(err, "Gagal memuat pratinjau.")); });
    return () => { live = false; };
  }, [source, initialData]);

  const send = async () => {
    setSending(true); setError(null);
    try {
      const res = await fetch("/api/staff/whatsapp/group-post", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source_table: source.table, source_id: source.id, mode, contact_ids: (data?.petugas ?? []).flatMap((p) => p.contactIds).filter((id) => !skipped.has(id)) }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error);
      const { sent = 0, failed = 0 } = json.petugas ?? {};
      onNotification(failed > 0 ? "error" : "success", `Terkirim ke grup${sent + failed > 0 ? ` · ${sent} petugas terkirim · ${failed} gagal` : ""}`);
      onClose();
    } catch (err) {
      setError(clientErrorMessage(err, "Gagal mengirim ke WhatsApp. Coba lagi nanti."));
    } finally { setSending(false); }
  };

  const last = data?.last;
  const lastAt = last ? new Date(last.created_at).toLocaleString("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <Modal isOpen onClose={() => { if (!sending) onClose(); }} className={MODAL_BACKDROP} label="Kirim ke grup WhatsApp">
      <div className="relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button type="button" onClick={onClose} disabled={sending} aria-label="Tutup kirim ke grup" className="absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h3 className="pr-9 text-base font-bold text-slate-900">Kirim ke grup WhatsApp jemaat?</h3>
        <p className="mt-1 break-words text-xs text-slate-500">{source.title}</p>
        {!data && !error && <p role="status" className="mt-4 text-sm text-slate-600">Memuat pratinjau...</p>}
        {data && (
          <div className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto">
            <fieldset className="space-y-1">
              <legend className="text-xs font-semibold text-slate-700">Jenis kiriman</legend>
              {([["biasa", "Kirim biasa"], ["pengingat", "Kirim sebagai pengingat"]] as const).map(([value, label]) => (
                <label key={value} className="flex min-h-11 items-center gap-2 text-xs text-slate-700">
                  <input type="radio" name="jenis-kiriman" value={value} checked={mode === value} disabled={sending} onChange={() => setPicked(value)} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <pre aria-label="Pratinjau pesan" className="whitespace-pre-wrap break-words rounded-xl bg-emerald-50 p-3 font-sans text-sm text-slate-800">{mode === "pengingat" ? data.reminderPreview : data.preview}</pre>
            {data.hasImage && <p className="text-xs text-slate-600">Flyer ikut terkirim sebagai gambar.</p>}
            {!!data.petugas?.length && (
              <fieldset className="space-y-1 pt-2">
                <legend className="text-xs font-semibold text-slate-700">Kirim juga ke petugas</legend>
                {data.petugas.map((p) => (
                  <label key={p.contactIds[0]} className="flex min-h-11 items-center gap-2 text-xs text-slate-700">
                    <input type="checkbox" checked={!skipped.has(p.contactIds[0])} disabled={sending}
                      onChange={() => setSkipped((prev) => { const next = new Set(prev); p.contactIds.forEach((id) => (next.has(id) ? next.delete(id) : next.add(id))); return next; })} />
                    <span>{p.name} · {p.roles.join(", ")} · {p.phone_masked}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <p className="text-xs text-slate-500">{last ? `Terakhir dikirim ${lastAt} WITA${last.sent_by_name ? ` oleh ${last.sent_by_name}` : ""}` : "Belum pernah dikirim ke grup."}</p>
            {data.autoReminder && <p className="text-xs text-slate-500">Pengingat otomatis terjadwal: {new Date(`${data.autoReminder.date}T00:00:00Z`).toLocaleDateString("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })}, sekitar 06.00 WITA.</p>}
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={sending} className="min-h-11 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50">Batal</button>
          <button type="button" onClick={send} disabled={sending || !data} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            <Send className="h-4 w-4" aria-hidden="true" />{sending ? "Mengirim..." : "Kirim ke grup"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
