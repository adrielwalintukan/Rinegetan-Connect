"use client";

import React, { useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BellRing, CalendarDays, ClipboardList, DoorOpen, Eye, FileCheck2, HandHeart, HeartHandshake } from "lucide-react";
import type { ContentItem } from "./ContentTable";
import type { TabType } from "./StaffDashboard";
import type { Course } from "@/types/courses";
import { VisitsChart } from "./VisitsChart";
import { countByStatus, summarizePageViews, upcomingWithin, witaToday, type DashboardStats } from "@/lib/staff/dashboard-stats";
import { can, TAB_PERMISSION } from "@/lib/staff/permissions";
import { formatServiceDate, formatTimeRange, leadRoles, serviceType, upcomingServices, type WorshipService } from "@/lib/worship/services";

interface DashboardOverviewProps {
  permissions: string[];
  announcements: ContentItem[];
  events: ContentItem[];
  schedules: ContentItem[];
  courses: Course[];
  prayer: { status: string }[];
  visits: { status: string }[];
  interest: { status: string }[];
  stats?: DashboardStats | null;
  worship?: WorshipService[];
  onOpenTab: (id: TabType) => void;
  now?: Date;
}

const CATEGORY_LABELS: Record<string, string> = {
  pengumuman: "Pengumuman",
  ibadah: "Ibadah",
  "pelajari-alkitab": "Pelajari Alkitab",
  "sekolah-sabat": "Sekolah Sabat",
};
const PAGE_LABELS: Record<string, string> = {
  "/": "Beranda",
  "/kegiatan": "Kegiatan",
  "/pengumuman": "Pengumuman",
  "/pelajari-alkitab": "Pelajari Alkitab",
  "/sekolah-sabat": "Sekolah Sabat",
  "/galeri": "Galeri",
  "/tentang": "Tentang",
  "/kontak": "Kontak",
};
const RANGES = [7, 30, 90] as const;

const card = "rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5";
const cardTitle = "text-base font-bold text-navy";
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const unavailable = <p className="mt-3 text-sm text-slate-500">Data belum tersedia.</p>;
const dateFormat = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const todayFormat = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const hourFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Makassar", hour: "2-digit", hour12: false });

function greeting(now: Date) {
  const hour = Number(hourFormat.format(now));
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

/** Tiny bar trend for a stat tile; decorative, the tile states the numbers in text. */
function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <span className="flex h-8 items-end gap-[2px]" aria-hidden="true">
      {values.map((value, i) => (
        <span key={i} className={`w-1.5 rounded-t-[2px] ${i >= values.length - 7 ? "bg-navy-400" : "bg-navy-100"}`} style={{ height: `${Math.max(8, (value / max) * 100)}%` }} />
      ))}
    </span>
  );
}

export function DashboardOverview({ permissions, announcements, events, schedules, courses, prayer, visits, interest, stats, worship = [], onOpenTab, now = new Date() }: DashboardOverviewProps) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const today = witaToday(now);
  const isNew = (rows: { status: string }[]) => rows.filter((row) => row.status === "new").length;
  const pastoral = [
    { id: "prayer" as TabType, label: "Permohonan doa baru", value: isNew(prayer), icon: HandHeart },
    { id: "visit" as TabType, label: "Kunjungan baru", value: isNew(visits), icon: DoorOpen },
    { id: "interest" as TabType, label: "Minat belajar baru", value: isNew(interest), icon: HeartHandshake },
  ].filter((item) => can(permissions, TAB_PERMISSION[item.id]));
  const content = [
    { id: "announcements" as TabType, label: "Pengumuman", counts: countByStatus(announcements) },
    { id: "events" as TabType, label: "Kegiatan", counts: countByStatus(events) },
    { id: "schedules" as TabType, label: "Jadwal Rutin", counts: countByStatus(schedules) },
    { id: "courses" as TabType, label: "Pelajari Alkitab", counts: countByStatus(courses) },
  ];
  const published = content.reduce((sum, row) => sum + row.counts.published, 0);
  const drafts = content.reduce((sum, row) => sum + row.counts.draft, 0);
  const agenda = upcomingWithin(events, now);
  const services = upcomingServices(worship, today, 6);
  const notifications = stats?.notifications ?? null;
  const notificationRows = notifications && Object.entries(CATEGORY_LABELS).map(([category, label]) => ({
    label, total: notifications.find((row) => row.category === category)?.total ?? 0,
  }));
  const notificationMax = Math.max(1, ...(notificationRows ?? []).map((row) => row.total));
  const subscribers = notificationRows?.reduce((sum, row) => sum + row.total, 0) ?? null;
  const views = stats?.pageViews ? summarizePageViews(stats.pageViews, range, today) : null;
  const fortnight = stats?.pageViews ? summarizePageViews(stats.pageViews, 14, today).daily.map((day) => day.views) : null;
  const thisWeek = fortnight ? fortnight.slice(7).reduce((a, b) => a + b, 0) : null;
  const lastWeek = fortnight ? fortnight.slice(0, 7).reduce((a, b) => a + b, 0) : null;
  const change = thisWeek !== null && lastWeek ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : null;
  const topMax = Math.max(1, ...(views?.top ?? []).map((row) => row.views));

  const kpis = [
    {
      key: "views", label: "Kunjungan 7 hari", icon: Eye,
      value: thisWeek === null ? "—" : thisWeek.toLocaleString("id-ID"),
      note: change === null ? (thisWeek === null ? "Statistik belum aktif" : "Belum ada pembanding minggu lalu") : `${change >= 0 ? "Naik" : "Turun"} ${Math.abs(change)}% dari minggu lalu`,
      trend: change, spark: fortnight,
    },
    { key: "published", label: "Konten terbit", icon: FileCheck2, value: published.toLocaleString("id-ID"), note: `${drafts} masih Draft`, tab: (drafts > 0 ? content.find((row) => row.counts.draft > 0)?.id : "announcements") as TabType },
    { key: "agenda", label: "Agenda 7 hari", icon: CalendarDays, value: String(agenda.length + services.length), note: `${services.length} jadwal pelayanan · ${agenda.length} kegiatan`, tab: "worship" as TabType },
    { key: "subs", label: "Pelanggan notifikasi", icon: BellRing, value: subscribers === null ? "—" : subscribers.toLocaleString("id-ID"), note: subscribers === null ? "Statistik belum aktif" : "Total langganan semua kategori" },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <p className="-mt-3 text-sm text-slate-600 sm:-mt-4">
        <span className="font-semibold text-navy">{greeting(now)}.</span> {todayFormat.format(now)} · WITA
      </p>

      <section aria-label="Ringkasan angka" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const body = (
            <>
              <span className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 sm:text-sm">{kpi.label}</span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-500 sm:h-9 sm:w-9"><Icon className="h-4 w-4" aria-hidden="true" /></span>
              </span>
              <span className="mt-2 flex items-end justify-between gap-2">
                <span className="text-2xl font-bold tabular-nums leading-none text-navy sm:text-3xl">{kpi.value}</span>
                {kpi.spark && kpi.spark.some((value) => value > 0) && <Sparkline values={kpi.spark} />}
              </span>
              <span className={`mt-2 flex items-center gap-1 text-[0.6875rem] leading-snug sm:text-xs ${kpi.trend == null ? "text-slate-500" : kpi.trend >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                {kpi.trend != null && (kpi.trend >= 0 ? <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />)}
                {kpi.note}
              </span>
            </>
          );
          return kpi.tab && can(permissions, TAB_PERMISSION[kpi.tab]) ? (
            <button key={kpi.key} type="button" onClick={() => onOpenTab(kpi.tab!)} className={`${card} flex flex-col text-left transition hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${focusRing}`}>{body}</button>
          ) : (
            <div key={kpi.key} className={`${card} flex flex-col`}>{body}</div>
          );
        })}
      </section>

      {pastoral.length > 0 && (
        <section aria-label="Permohonan jemaat" className="grid grid-cols-3 gap-2 sm:gap-4">
          {pastoral.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenTab(item.id)}
                className={`${card} group flex min-h-11 flex-col items-start gap-1 !p-3 text-left sm:flex-row sm:items-center sm:gap-4 sm:!p-5 transition hover:border-navy-200 ${focusRing}`}
              >
                <span className={`hidden h-11 w-11 shrink-0 items-center sm:flex justify-center rounded-xl ${item.value > 0 ? "bg-sabbath-100 text-sabbath-700" : "bg-slate-100 text-slate-500"}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-2xl font-bold leading-none text-navy sm:text-3xl">{item.value}</span>
                  <span className="mt-1 block text-xs leading-snug text-slate-600 sm:text-sm">{item.label}</span>
                </span>
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block transition group-hover:translate-x-0.5 group-hover:text-navy motion-reduce:transition-none" aria-hidden="true" />
              </button>
            );
          })}
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-3">
        <section className={`${card} xl:col-span-2`} aria-labelledby="dash-views">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="dash-views" className={cardTitle}>Kunjungan halaman</h2>
              <p className="mt-1 text-xs text-slate-500">Jumlah halaman dibuka, bukan jumlah orang. Kunjungan dari perangkat staff tidak dihitung.</p>
            </div>
            <div role="group" aria-label="Rentang waktu" className="inline-flex rounded-xl bg-slate-100 p-1">
              {RANGES.map((days) => (
                <button key={days} type="button" aria-pressed={range === days} onClick={() => setRange(days)} className={`min-h-9 min-w-12 rounded-lg px-2.5 text-xs font-semibold transition motion-reduce:transition-none ${focusRing} ${range === days ? "bg-white text-navy shadow-sm" : "text-slate-600 hover:text-navy"}`}>
                  {days} hari
                </button>
              ))}
            </div>
          </div>
          {!views ? unavailable : views.total === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Belum ada kunjungan tercatat.</p>
          ) : (
            <>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
                <span className="text-3xl font-bold tabular-nums text-navy">{views.total.toLocaleString("id-ID")}</span>
                <span className="text-xs text-slate-500">rata-rata {String(Math.round((views.total / range) * 10) / 10).replace(".", ",")} per hari</span>
              </p>
              <VisitsChart daily={views.daily} total={views.total} />
            </>
          )}
        </section>

        <section className={card} aria-labelledby="dash-top">
          <h2 id="dash-top" className={cardTitle}>Halaman teratas</h2>
          <p className="mt-1 text-xs text-slate-500">{range} hari terakhir</p>
          {!views ? <p className="mt-3 text-sm text-slate-500">Statistik belum aktif.</p> : views.top.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Belum ada halaman yang dibuka.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {views.top.slice(0, 8).map((row) => (
                <li key={row.path}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-navy">{PAGE_LABELS[row.path] ?? row.path}</span>
                      {PAGE_LABELS[row.path] && <span className="ml-1.5 font-mono text-[0.6875rem] text-slate-500">{row.path}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums font-semibold text-navy">{row.views.toLocaleString("id-ID")}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                    <div className="h-full rounded-full bg-navy-400" style={{ width: `${(row.views / topMax) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <section className={card} aria-labelledby="dash-agenda">
          <h2 id="dash-agenda" className={cardTitle}>Agenda 7 hari ke depan</h2>
          {agenda.length === 0 && services.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Tidak ada kegiatan atau jadwal pelayanan terbit dalam 7 hari ke depan.</p>
          ) : (
            <ol className="relative mt-4 space-y-1 border-l border-slate-200 pl-4">
              {services.map((service) => (
                <li key={service.id} className="relative">
                  <span className="absolute -left-[1.3rem] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-navy-400" aria-hidden="true" />
                  <button type="button" onClick={() => onOpenTab("worship")} className={`flex min-h-11 w-full items-start gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50 ${focusRing}`}>
                    <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-navy-400" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold text-navy">{serviceType(service.service_type).label}</span>
                      <span className="block text-xs text-slate-600">{formatServiceDate(service.service_date)} · {formatTimeRange(service)}</span>
                      {leadRoles(service).map((role) => <span key={role.role} className="block text-xs text-slate-500">{role.role}: {role.names.join(", ")}</span>)}
                    </span>
                  </button>
                </li>
              ))}
              {agenda.map((event) => (
                <li key={event.id} className="relative">
                  <span className="absolute -left-[1.3rem] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-sabbath-500" aria-hidden="true" />
                  <button type="button" onClick={() => onOpenTab("events")} className={`flex min-h-11 w-full items-start gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50 ${focusRing}`}>
                    <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-sabbath-600" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold text-navy">{event.title}</span>
                      <span className="block text-xs text-slate-600">{dateFormat.format(new Date(String(event.starts_at)))} WITA</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={card} aria-labelledby="dash-content">
          <h2 id="dash-content" className={cardTitle}>Status konten</h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-hidden="true">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-navy" />Terbit</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />Draft</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sabbath-300" />Arsip</span>
          </div>
          <ul className="mt-4 space-y-2">
            {content.map(({ id, label, counts }) => {
              const total = counts.published + counts.draft + counts.archived;
              const pct = (value: number) => `${total ? (value / total) * 100 : 0}%`;
              return (
                <li key={id}>
                  <button type="button" onClick={() => onOpenTab(id)} className={`block min-h-11 w-full rounded-xl px-2 py-1.5 text-left hover:bg-slate-50 ${focusRing}`}>
                    <span className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold text-navy">{label}</span>
                      <span className="text-xs text-slate-600">{counts.published} terbit · {counts.draft} draft · {counts.archived} arsip</span>
                    </span>
                    <span className="mt-1.5 flex h-2 gap-[2px] overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                      {counts.published > 0 && <span className="rounded-full bg-navy" style={{ width: pct(counts.published) }} />}
                      {counts.draft > 0 && <span className="rounded-full bg-slate-300" style={{ width: pct(counts.draft) }} />}
                      {counts.archived > 0 && <span className="rounded-full bg-sabbath-300" style={{ width: pct(counts.archived) }} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={card} aria-labelledby="dash-notif">
          <h2 id="dash-notif" className={cardTitle}>Langganan notifikasi</h2>
          <p className="mt-1 text-xs text-slate-500">Jumlah perangkat yang berlangganan per kategori.</p>
          {!notificationRows ? unavailable : (
            <ul className="mt-4 space-y-3">
              {notificationRows.map((row) => (
                <li key={row.label}>
                  <div className="flex justify-between text-sm"><span className="text-slate-700">{row.label}</span><span className="tabular-nums font-bold text-navy">{row.total}</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                    <div className="h-full rounded-full bg-sabbath" style={{ width: `${(row.total / notificationMax) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
