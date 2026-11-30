"use client";

import React from "react";
import { ArrowRight, CalendarDays, ClipboardList, DoorOpen, HandHeart, HeartHandshake } from "lucide-react";
import type { ContentItem } from "./ContentTable";
import type { TabType } from "./StaffDashboard";
import type { Course } from "@/types/courses";
import { countByStatus, summarizePageViews, upcomingWithin, witaToday, type DashboardStats } from "@/lib/staff/dashboard-stats";
import { formatServiceDate, formatTimeRange, leadRoles, serviceType, upcomingServices, type WorshipService } from "@/lib/worship/services";

interface DashboardOverviewProps {
  role: "admin" | "editor";
  announcements: ContentItem[];
  events: ContentItem[];
  schedules: ContentItem[];
  departments: ContentItem[];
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

const card = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
const cardTitle = "text-base font-bold text-navy";
const unavailable = <p className="mt-3 text-sm text-slate-500">Data belum tersedia.</p>;
const dateFormat = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const shortDay = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", day: "numeric", month: "short" });

export function DashboardOverview({ role, announcements, events, schedules, departments, courses, prayer, visits, interest, stats, worship = [], onOpenTab, now = new Date() }: DashboardOverviewProps) {
  const isNew = (rows: { status: string }[]) => rows.filter((row) => row.status === "new").length;
  const pastoral = [
    { id: "prayer" as TabType, label: "Permohonan doa baru", value: isNew(prayer), icon: HandHeart },
    { id: "visit" as TabType, label: "Kunjungan baru", value: isNew(visits), icon: DoorOpen },
    { id: "interest" as TabType, label: "Minat belajar baru", value: isNew(interest), icon: HeartHandshake },
  ];
  const content = [
    { id: "announcements" as TabType, label: "Pengumuman", counts: countByStatus(announcements) },
    { id: "events" as TabType, label: "Kegiatan", counts: countByStatus(events) },
    { id: "schedules" as TabType, label: "Jadwal Rutin", counts: countByStatus(schedules) },
    { id: "departments" as TabType, label: "Departemen", counts: countByStatus(departments) },
    { id: "courses" as TabType, label: "Pelajari Alkitab", counts: countByStatus(courses) },
  ];
  const agenda = upcomingWithin(events, now);
  const services = upcomingServices(worship, witaToday(now), 6);
  const notifications = stats?.notifications ?? null;
  const notificationRows = notifications && Object.entries(CATEGORY_LABELS).map(([category, label]) => ({
    label, total: notifications.find((row) => row.category === category)?.total ?? 0,
  }));
  const notificationMax = Math.max(1, ...(notificationRows ?? []).map((row) => row.total));
  const views = stats?.pageViews ? summarizePageViews(stats.pageViews, 30, witaToday(now)) : null;
  const viewMax = Math.max(1, ...(views?.daily ?? []).map((day) => day.views));

  return (
    <div className="space-y-4 sm:space-y-6">
      {role === "admin" && (
        <section aria-label="Permohonan jemaat" className="grid grid-cols-3 gap-2 sm:gap-4">
          {pastoral.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenTab(item.id)}
                className={`${card} group flex min-h-11 flex-col items-start gap-1 !p-3 text-left sm:flex-row sm:items-center sm:gap-4 sm:!p-5 transition hover:border-navy-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy`}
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 sm:gap-6">
        <section className={card} aria-labelledby="dash-content">
          <h2 id="dash-content" className={cardTitle}>Status konten</h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-hidden="true">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-navy" />Terbit</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />Draft</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sabbath-300" />Arsip</span>
          </div>
          <ul className="mt-4 space-y-3">
            {content.map(({ id, label, counts }) => {
              const total = counts.published + counts.draft + counts.archived;
              const pct = (value: number) => `${total ? (value / total) * 100 : 0}%`;
              return (
                <li key={id}>
                  <button type="button" onClick={() => onOpenTab(id)} className="block min-h-11 w-full rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
                    <span className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold text-navy">{label}</span>
                      <span className="text-xs text-slate-600">{counts.published} terbit · {counts.draft} draft · {counts.archived} arsip</span>
                    </span>
                    <span className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                      <span className="bg-navy" style={{ width: pct(counts.published) }} />
                      <span className="bg-slate-300" style={{ width: pct(counts.draft) }} />
                      <span className="bg-sabbath-300" style={{ width: pct(counts.archived) }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={card} aria-labelledby="dash-agenda">
          <h2 id="dash-agenda" className={cardTitle}>Agenda 7 hari ke depan</h2>
          {services.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-100">
              {services.map((service) => (
                <li key={service.id}>
                  <button type="button" onClick={() => onOpenTab("worship")} className="flex min-h-11 w-full items-start gap-3 py-2.5 text-left">
                    <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-navy-400" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold text-navy">{serviceType(service.service_type).label}</span>
                      <span className="block text-xs text-slate-600">{formatServiceDate(service.service_date)} · {formatTimeRange(service)}</span>
                      {leadRoles(service).map((role) => <span key={role.role} className="block text-xs text-slate-500">{role.role}: {role.names.join(", ")}</span>)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {agenda.length === 0 && services.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Tidak ada kegiatan atau jadwal pelayanan terbit dalam 7 hari ke depan.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {agenda.map((event) => (
                <li key={event.id} className="flex items-start gap-3 py-2.5">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-sabbath-600" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-navy">{event.title}</p>
                    <p className="text-xs text-slate-600">{dateFormat.format(new Date(String(event.starts_at)))} WITA</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card} aria-labelledby="dash-notif">
          <h2 id="dash-notif" className={cardTitle}>Langganan notifikasi</h2>
          <p className="mt-1 text-xs text-slate-500">Jumlah perangkat yang berlangganan per kategori.</p>
          {!notificationRows ? unavailable : (
            <ul className="mt-4 space-y-3">
              {notificationRows.map((row) => (
                <li key={row.label}>
                  <div className="flex justify-between text-sm"><span className="text-slate-700">{row.label}</span><span className="font-bold text-navy">{row.total}</span></div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                    <div className="h-full rounded-full bg-sabbath" style={{ width: `${(row.total / notificationMax) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card} aria-labelledby="dash-views">
          <h2 id="dash-views" className={cardTitle}>Kunjungan halaman 30 hari</h2>
          <p className="mt-1 text-xs text-slate-500">Jumlah halaman dibuka, bukan jumlah orang. Kunjungan dari perangkat staf tidak dihitung.</p>
          {!views ? unavailable : views.total === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Belum ada kunjungan tercatat.</p>
          ) : (
            <>
              <p className="mt-3 text-3xl font-bold text-navy">{views.total.toLocaleString("id-ID")}</p>
              <div className="mt-3 flex h-24 items-end gap-0.5" role="img" aria-label={`Grafik kunjungan harian, total ${views.total} dalam 30 hari`}>
                {views.daily.map((day) => (
                  <div key={day.day} className="flex-1 rounded-t-sm bg-navy-400" style={{ height: `${Math.max(day.views ? 4 : 1, (day.views / viewMax) * 100)}%` }} title={`${shortDay.format(new Date(`${day.day}T00:00:00Z`))}: ${day.views}`} />
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[0.6875rem] text-slate-500" aria-hidden="true">
                <span>{shortDay.format(new Date(`${views.daily[0].day}T00:00:00Z`))}</span>
                <span>Hari ini</span>
              </div>
              <h3 className="mt-4 text-sm font-semibold text-navy">Halaman teratas</h3>
              <ol className="mt-2 space-y-1.5">
                {views.top.map((row) => (
                  <li key={row.path} className="flex justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-mono text-xs text-slate-700">{row.path}</span>
                    <span className="shrink-0 font-semibold text-navy">{row.views}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
