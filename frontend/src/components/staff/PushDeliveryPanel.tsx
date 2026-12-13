"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Send } from "lucide-react";
import { clientErrorMessage } from "@/lib/api/errors";

const ENDPOINT = "/api/staff/notifikasi";

interface Stats {
  configured: boolean;
  subscribers: number;
  waiting_outbox: number;
  pending: number;
  sent_24h: number;
  failed_24h: number;
  skipped_24h: number;
}
interface Summary { queued: number; attempted: number; sent: number; retry: number; failed: number; gone: number }

const CARDS: { key: keyof Omit<Stats, "configured">; label: string; note: string }[] = [
  { key: "subscribers", label: "Perangkat berlangganan", note: "Yang sudah memilih kategori" },
  { key: "waiting_outbox", label: "Konten menunggu", note: "Baru terbit, belum dibagi" },
  { key: "pending", label: "Menunggu kirim", note: "Termasuk percobaan ulang" },
  { key: "sent_24h", label: "Terkirim 24 jam", note: "Diterima layanan push" },
  { key: "failed_24h", label: "Gagal 24 jam", note: "Setelah semua percobaan" },
  { key: "skipped_24h", label: "Dilewati batas", note: "Maks 1 per 6 jam per kategori" },
];

/** Portal Staff view of Web Push: counts only (no endpoint or key) and a button to send what is waiting. */
export function PushDeliveryPanel() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(ENDPOINT, { cache: "no-store" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.data) throw new Error(typeof json.error === "string" ? json.error : "Ringkasan notifikasi gagal dimuat.");
      setStats(json.data as Stats);
      setError(null);
    } catch (err) {
      setError(clientErrorMessage(err, "Ringkasan notifikasi gagal dimuat."));
    }
  }, []);

  // Deferred one tick so the first fetch is not a synchronous state update inside the effect.
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const sendNow = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(ENDPOINT, { method: "POST" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.data) throw new Error(typeof json.error === "string" ? json.error : "Pengiriman gagal. Silakan coba lagi.");
      const r = json.data as Summary;
      setMessage(r.attempted === 0 ? "Tidak ada notifikasi yang perlu dikirim sekarang." : `Dicoba ${r.attempted}: ${r.sent} terkirim, ${r.retry} diulang nanti, ${r.failed} gagal, ${r.gone} perangkat dihapus.`);
      setError(null);
      await load();
    } catch (err) {
      setError(clientErrorMessage(err, "Pengiriman gagal. Silakan coba lagi."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Pengiriman notifikasi jemaat" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="max-w-prose text-sm text-slate-600">
            Pengumuman, jadwal ibadah, dan pelajaran yang baru terbit dikirim ke perangkat jemaat yang memilih kategorinya. Pengiriman otomatis berjalan terjadwal; tombol di kanan mengirim yang menunggu sekarang.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-navy/20 px-4 text-sm font-semibold text-navy hover:bg-navy-50 disabled:opacity-50">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />Muat ulang
          </button>
          <button type="button" onClick={() => void sendNow()} disabled={busy || stats?.configured === false} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 text-sm font-semibold text-white shadow-sm hover:bg-navy/90 disabled:opacity-50">
            <Send className="h-4 w-4" aria-hidden="true" />{busy ? "Mengirim..." : "Kirim sekarang"}
          </button>
        </div>
      </div>

      {stats?.configured === false && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Kunci notifikasi belum diisi di server, jadi belum ada yang bisa dikirim. Minta Admin mengisi pengaturan notifikasi di Vercel.</p>
      )}
      {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      {error && <p role="alert" className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {CARDS.map((card) => (
          <div key={card.key} className="rounded-2xl border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{card.label}</dt>
            <dd className="mt-1 text-2xl font-bold text-navy">{stats ? stats[card.key] : "…"}</dd>
            <p className="mt-1 text-xs text-slate-500">{card.note}</p>
          </div>
        ))}
      </dl>
    </section>
  );
}
