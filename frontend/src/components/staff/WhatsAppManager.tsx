"use client";

import React, { useEffect, useRef, useState } from "react";
import { Plus, RotateCw, Send, Trash2 } from "lucide-react";
import { clientErrorMessage } from "@/lib/api/errors";

export interface WhatsAppSettings { group_chat_id: string | null; group_name: string | null }
export interface WhatsAppRecipient {
  id: string; name: string; phone: string; active: boolean;
  notify_prayer: boolean; notify_visit: boolean; notify_study_interest: boolean;
}
export interface WhatsAppFailure { id: string; kind?: string; label?: string | null; source_table: string | null; recipient_id: string | null; error: string | null; created_at: string }
export interface WhatsAppStatus { configured: boolean; status: string; me: string | null; group_needs_reselect?: boolean }

interface Props {
  initialSettings: WhatsAppSettings | null;
  initialRecipients: WhatsAppRecipient[];
  initialFailures: WhatsAppFailure[];
  error?: string | null;
  /** Test seam: skips the status request when given. */
  initialStatus?: WhatsAppStatus | null;
  onNotification: (type: "success" | "error", message: string) => void;
}

const FLAGS = [["notify_prayer", "Doa"], ["notify_visit", "Kunjungan"], ["notify_study_interest", "Minat belajar"]] as const;
const SOURCES: Record<string, string> = { prayer_requests: "Doa", visitor_submissions: "Kunjungan", study_interest_leads: "Minat belajar" };
const STATUS_LABEL: Record<string, string> = {
  WORKING: "Terhubung", SCAN_QR_CODE: "Perlu pindai kode QR", STARTING: "Sedang memulai", STOPPED: "Berhenti", FAILED: "Gagal",
  UNREACHABLE: "Tidak dapat dihubungi", NOT_CONFIGURED: "WhatsApp belum dikonfigurasi",
};
const POLL_MS = 3000;
const QR_REFRESH_MS = 15000;
const GANTI_LIMIT_MS = 180000;
const last4 = (me: string) => `…${me.replace(/@.*/, "").slice(-4)}`;
const btn = "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-50";
const input = "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy";

/** `62812…@c.us` to `0812-3456-7890`. */
export function readablePhone(chatId: string) {
  return `0${chatId.replace(/^62/, "").replace(/@c\.us$/, "")}`.replace(/(\d{4})(?=\d)/g, "$1-");
}

async function api(path: string, method: string, body?: object) {
  const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Permintaan gagal");
  return json;
}

export function WhatsAppManager({ initialSettings, initialRecipients, initialFailures, error, initialStatus = null, onNotification }: Props) {
  const [status, setStatus] = useState<WhatsAppStatus | null>(initialStatus);
  const [statusFailed, setStatusFailed] = useState(false);
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [settings, setSettings] = useState(initialSettings);
  const [recipients, setRecipients] = useState(initialRecipients);
  const [failures, setFailures] = useState(initialFailures);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  // Ganti nomor bot: confirm -> scan QR (polled) -> connected, or timeout after 3 minutes.
  const [ganti, setGanti] = useState<"idle" | "confirm" | "scan" | "done" | "timeout">("idle");
  const [qrStamp, setQrStamp] = useState(0);
  const [qrReady, setQrReady] = useState(false);
  const seenOff = useRef(false); // WORKING only counts once the old session was seen going away

  // Loaded here, not in page.tsx, so the portal stays fast when the WAHA laptop is off.
  useEffect(() => {
    if (initialStatus) return;
    api("/api/staff/whatsapp/status", "GET").then(setStatus).catch(() => setStatusFailed(true));
  }, [initialStatus]);
  const working = status?.status === "WORKING";
  // The parent recreates onNotification every render; a ref keeps this effect to one fetch per `working` change.
  const notify = useRef(onNotification);
  useEffect(() => { notify.current = onNotification; });
  useEffect(() => {
    if (working) api("/api/staff/whatsapp/groups", "GET").then((json) => setGroups(json.groups)).catch(() => notify.current("error", "Daftar grup gagal dimuat."));
  }, [working, status?.me]);

  useEffect(() => {
    if (ganti !== "scan") return;
    const started = Date.now();
    seenOff.current = false;
    const poll = setInterval(async () => {
      if (Date.now() - started > GANTI_LIMIT_MS) { setGanti("timeout"); return; }
      try {
        const next: WhatsAppStatus = await api("/api/staff/whatsapp/status", "GET");
        if (next.status !== "WORKING") seenOff.current = true;
        else if (seenOff.current) { setStatus(next); setGanti("done"); }
      } catch { /* keep polling until the limit */ }
    }, POLL_MS);
    const refresh = setInterval(() => setQrStamp(Date.now()), QR_REFRESH_MS);
    return () => { clearInterval(poll); clearInterval(refresh); };
  }, [ganti]);

  const startGanti = async () => {
    setBusy(true);
    try {
      await api("/api/staff/whatsapp/session", "POST", { action: "ganti" });
      setQrReady(false); setQrStamp(Date.now()); setGanti("scan");
    } catch (err) { setGanti("idle"); onNotification("error", clientErrorMessage(err, "Gagal mengganti nomor bot")); }
    finally { setBusy(false); }
  };

  const run = async (work: () => Promise<void>, failure: string) => {
    setBusy(true);
    try { await work(); } catch (err) { onNotification("error", clientErrorMessage(err, failure)); } finally { setBusy(false); }
  };

  const pickGroup = (id: string) => {
    const group = groups.find((entry) => entry.id === id);
    if (group) run(async () => {
      await api("/api/staff/whatsapp/settings", "POST", { group_chat_id: group.id, group_name: group.name });
      setSettings({ group_chat_id: group.id, group_name: group.name });
      setStatus((prev) => (prev ? { ...prev, group_needs_reselect: false } : prev));
      onNotification("success", "Grup WhatsApp disimpan");
    }, "Gagal menyimpan grup");
  };

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => {
      const { data } = await api("/api/staff/whatsapp/recipients", "POST", { name, phone });
      setRecipients((prev) => [...prev, data]);
      setName(""); setPhone("");
      onNotification("success", "Penerima ditambahkan");
    }, "Gagal menambah penerima");
  };

  const patch = (recipient: WhatsAppRecipient, change: Partial<WhatsAppRecipient>) => run(async () => {
    const { data } = await api(`/api/staff/whatsapp/recipients/${recipient.id}`, "PATCH", change);
    setRecipients((prev) => prev.map((entry) => (entry.id === recipient.id ? data : entry)));
  }, "Gagal memperbarui penerima");

  const remove = (recipient: WhatsAppRecipient) => {
    if (!window.confirm(`Hapus penerima ${recipient.name}?`)) return;
    run(async () => {
      await api(`/api/staff/whatsapp/recipients/${recipient.id}`, "DELETE");
      setRecipients((prev) => prev.filter((entry) => entry.id !== recipient.id));
      onNotification("success", "Penerima dihapus");
    }, "Gagal menghapus penerima");
  };

  const sendTest = (recipient: WhatsAppRecipient) => run(async () => {
    await api("/api/staff/whatsapp/test", "POST", { recipient_id: recipient.id });
    onNotification("success", `Pesan uji terkirim ke ${recipient.name}`);
  }, "Pesan uji gagal dikirim");

  const retry = (failure: WhatsAppFailure) => run(async () => {
    await api("/api/staff/whatsapp/retry", "POST", { message_id: failure.id });
    setFailures((prev) => prev.filter((entry) => entry.id !== failure.id));
    onNotification("success", "Pesan terkirim ulang");
  }, "Pengiriman ulang gagal");

  const nameOf = (id: string | null) => recipients.find((entry) => entry.id === id)?.name ?? "Penerima dihapus";
  const section = "space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <section aria-labelledby="wa-status" className={section}>
        <h3 id="wa-status" className="font-bold text-navy">Status</h3>
        {status?.status === "NOT_CONFIGURED" ? (
          <p role="status" className="text-sm text-amber-800">
            WhatsApp belum dikonfigurasi. Ikuti panduan di <code>ops/whatsapp/README.md</code> untuk menyiapkannya.
          </p>
        ) : status ? (
          <p role="status" className="text-sm text-slate-700">
            {STATUS_LABEL[status.status] ?? status.status}{status.me ? ` · ${last4(status.me)}` : ""}
          </p>
        ) : (
          <p role="status" className="text-sm text-slate-600">{statusFailed ? "Status gagal dimuat." : "Memuat status..."}</p>
        )}
        {ganti === "idle" ? (
          <button type="button" disabled={busy || !status?.configured || status.status === "NOT_CONFIGURED"} onClick={() => setGanti("confirm")} className={`${btn} border border-slate-200 text-navy hover:bg-slate-100`}>
            Ganti nomor bot
          </button>
        ) : ganti === "confirm" ? (
          <div role="alertdialog" aria-label="Konfirmasi ganti nomor bot" className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <p>Nomor bot sekarang akan diputus. Siapkan HP nomor baru untuk scan QR.</p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={startGanti} className={`${btn} bg-navy text-white hover:bg-navy/90`}>Lanjutkan</button>
              <button type="button" disabled={busy} onClick={() => setGanti("idle")} className={`${btn} text-navy hover:bg-white`}>Batal</button>
            </div>
          </div>
        ) : ganti === "scan" ? (
          <div className="space-y-2">
            <p className="text-sm text-slate-700">Pindai kode QR dengan WhatsApp di HP nomor baru.</p>
            {/* Same-origin route: the WAHA URL and key never reach the browser. */}
            {!qrReady && <p role="status" className="text-sm text-slate-600">Menyiapkan QR…</p>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/staff/whatsapp/qr?t=${qrStamp}`} alt="Kode QR WhatsApp" onLoad={() => setQrReady(true)} onError={() => setTimeout(() => setQrStamp(Date.now()), 2000)}
              className={`h-56 w-56 rounded-xl border border-slate-200 ${qrReady ? "" : "hidden"}`} />
          </div>
        ) : ganti === "done" ? (
          <p role="status" className="text-sm font-semibold text-emerald-800">
            Tersambung: …{status?.me ? status.me.replace(/@.*/, "").slice(-4) : ""}
            <button type="button" onClick={() => setGanti("idle")} className="ml-3 text-xs font-semibold text-navy underline">Tutup</button>
          </p>
        ) : (
          <div className="space-y-2 text-sm text-red-700">
            <p role="alert">Nomor baru belum tersambung dalam 3 menit.</p>
            <button type="button" disabled={busy} onClick={startGanti} className={`${btn} bg-navy text-white hover:bg-navy/90`}>Coba lagi</button>
          </div>
        )}
        {status?.group_needs_reselect && (
          <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Nomor bot berganti. Pilih ulang grup jemaat.</p>
        )}
        <label htmlFor="wa-group" className="block text-sm font-semibold text-navy">Grup WhatsApp jemaat</label>
        <select id="wa-group" value={settings?.group_chat_id ?? ""} disabled={busy || !working || (ganti !== "idle" && ganti !== "done")} onChange={(e) => pickGroup(e.target.value)} className={input}>
          <option value="" disabled>{working ? "Pilih grup" : "Tersedia saat WhatsApp terhubung"}</option>
          {settings?.group_chat_id && !groups.some((entry) => entry.id === settings.group_chat_id) && (
            <option value={settings.group_chat_id}>{settings.group_name}</option>
          )}
          {groups.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </section>

      <section aria-labelledby="wa-recipients" className={section}>
        <h3 id="wa-recipients" className="font-bold text-navy">Penerima notifikasi staf</h3>
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="wa-name" className="block text-xs font-semibold text-slate-700">Nama</label>
            <input id="wa-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={input} />
          </div>
          <div>
            <label htmlFor="wa-phone" className="block text-xs font-semibold text-slate-700">Nomor WhatsApp</label>
            <input id="wa-phone" required inputMode="tel" placeholder="0812-3456-7890" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} />
          </div>
          <button type="submit" disabled={busy} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy/90 disabled:opacity-50">
            <Plus className="h-4 w-4" aria-hidden="true" /> Tambah
          </button>
        </form>
        {recipients.length === 0 ? (
          <p className="text-sm text-slate-600">Belum ada penerima.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-600">
                  <th scope="col" className="py-2 pr-2">Penerima</th>
                  {FLAGS.map(([, label]) => <th key={label} scope="col" className="px-2 text-center">{label}</th>)}
                  <th scope="col" className="px-2 text-center">Aktif</th>
                  <th scope="col" className="py-2 pl-2"><span className="sr-only">Tindakan</span></th>
                </tr>
              </thead>
              <tbody>
                {recipients.map((recipient) => (
                  <tr key={recipient.id} className="border-b border-slate-100">
                    <td className="py-2 pr-2"><span className="block font-semibold text-navy">{recipient.name}</span><span className="text-xs text-slate-600">{readablePhone(recipient.phone)}</span></td>
                    {FLAGS.map(([flag, label]) => (
                      <td key={flag} className="px-2 text-center">
                        <input type="checkbox" className="h-5 w-5" aria-label={`${label} untuk ${recipient.name}`} checked={recipient[flag]} disabled={busy} onChange={(e) => patch(recipient, { [flag]: e.target.checked })} />
                      </td>
                    ))}
                    <td className="px-2 text-center">
                      <input type="checkbox" className="h-5 w-5" aria-label={`Aktif untuk ${recipient.name}`} checked={recipient.active} disabled={busy} onChange={(e) => patch(recipient, { active: e.target.checked })} />
                    </td>
                    <td className="py-2 pl-2">
                      <div className="flex justify-end gap-1">
                        <button type="button" disabled={busy || !working} onClick={() => sendTest(recipient)} className={`${btn} text-navy hover:bg-slate-100`}><Send className="h-4 w-4" aria-hidden="true" />Kirim uji</button>
                        <button type="button" disabled={busy} onClick={() => remove(recipient)} aria-label={`Hapus ${recipient.name}`} className={`${btn} text-red-600 hover:bg-red-50`}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="wa-failures" className={section}>
        <h3 id="wa-failures" className="font-bold text-navy">Pesan gagal (7 hari terakhir)</h3>
        {failures.length === 0 ? (
          <p className="text-sm text-slate-600">Tidak ada pesan gagal.</p>
        ) : (
          <ul className="space-y-2">
            {failures.map((failure) => (
              <li key={failure.id} className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-navy">{failure.kind === "petugas" ? `Petugas · ${failure.label ?? "Kontak dihapus"}` : `${SOURCES[failure.source_table ?? ""] ?? "Lainnya"} · ${nameOf(failure.recipient_id)}`}</p>
                  <p className="text-xs text-slate-600">
                    {new Date(failure.created_at).toLocaleString("id-ID", { timeZone: "Asia/Makassar", dateStyle: "medium", timeStyle: "short" })} WITA
                  </p>
                  {failure.error && <p className="break-words text-xs text-red-700">{failure.error}</p>}
                </div>
                <button type="button" disabled={busy || !working} onClick={() => retry(failure)} className={`${btn} shrink-0 bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}>
                  <RotateCw className="h-4 w-4" aria-hidden="true" />Kirim ulang
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
