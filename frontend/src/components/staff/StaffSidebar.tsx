"use client";

import React, { useEffect, useRef, useState } from "react";
import { LogOut, Menu, X, type LucideIcon } from "lucide-react";
import { AdventistSymbol } from "@/components/identity/AdventistSymbol";
import type { TabType } from "./StaffDashboard";

export interface StaffNavItem {
  id: TabType;
  label: string;
  icon: LucideIcon;
}

interface StaffSidebarProps {
  tabs: StaffNavItem[];
  activeTab: TabType;
  onSelect: (id: TabType) => void;
  role: "admin" | "editor";
  userEmail: string;
  badges?: Partial<Record<TabType, number>>;
}

const GROUPS: { label: string; ids: TabType[] }[] = [
  { label: "Ringkasan", ids: ["dashboard"] },
  { label: "Konten", ids: ["announcements", "events", "schedules", "worship", "departments", "courses"] },
  { label: "Media", ids: ["media", "banners"] },
  { label: "Jemaat", ids: ["interest", "prayer", "visit"] },
  { label: "Pengaturan", ids: ["audit", "staff"] },
];

function NavContent({ tabs, activeTab, onSelect, role, userEmail, badges = {} }: StaffSidebarProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5">
        <AdventistSymbol className="h-10 w-10 shrink-0 text-white" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">GMAHK Rinegetan</p>
          <p className="truncate text-xs text-navy-200">Portal Staf</p>
        </div>
      </div>

      <nav aria-label="Menu portal staf" className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {GROUPS.map((group) => {
          const items = group.ids
            .map((id) => tabs.find((tab) => tab.id === id))
            .filter((tab): tab is StaffNavItem => Boolean(tab));
          if (items.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="px-3 pb-1.5 text-[0.6875rem] font-bold uppercase tracking-wider text-navy-200/80">{group.label}</p>
              <ul className="space-y-0.5">
                {items.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  const badge = badges[tab.id] ?? 0;
                  return (
                    <li key={tab.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(tab.id)}
                        aria-current={isActive ? "page" : undefined}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sabbath motion-reduce:transition-none ${
                          isActive ? "bg-sabbath text-navy shadow-sm" : "text-navy-50 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="flex-1 truncate">{tab.label}</span>
                        {badge > 0 && (
                          <span
                            className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-[0.6875rem] font-bold ${isActive ? "bg-navy text-white" : "bg-sabbath text-navy"}`}
                            aria-label={`${badge} baru`}
                          >
                            {badge > 99 ? "99+" : badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-4 py-4">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-mono text-xs text-navy-100" title={userEmail}>{userEmail}</p>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-bold uppercase ${role === "admin" ? "bg-sabbath-100 text-sabbath-700" : "bg-emerald-100 text-emerald-800"}`}>
            {role}
          </span>
        </div>
        <form action="/auth/signout" method="post" className="mt-3">
          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-3 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sabbath"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Keluar
          </button>
        </form>
      </div>
    </div>
  );
}

export function StaffSidebar(props: StaffSidebarProps) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const activeLabel = props.tabs.find((tab) => tab.id === props.activeTab)?.label ?? "Portal Staf";

  const close = () => {
    setOpen(false);
    menuButton.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    (panel.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? panel.current?.querySelector<HTMLElement>("button"))?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const controls = Array.from(panel.current.querySelectorAll<HTMLElement>("button:not(:disabled)"));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const select = (id: TabType) => {
    props.onSelect(id);
    if (open) close();
  };

  return (
    <>
      {/* Phones and tablets: compact top bar; the menu opens as a drawer. */}
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-navy px-3 py-2 text-white shadow-sm lg:hidden">
        <button
          ref={menuButton}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Buka menu"
          aria-expanded={open}
          aria-controls="staff-drawer"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sabbath"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <AdventistSymbol className="h-8 w-8 shrink-0 text-white" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{activeLabel}</p>
          <p className="truncate text-[0.6875rem] text-navy-200">Portal Staf</p>
        </div>
      </header>

      {/* Desktop: fixed sidebar. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-navy lg:block">
        <NavContent {...props} onSelect={select} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Tutup menu" tabIndex={-1} onClick={close} className="absolute inset-0 h-full w-full bg-navy-900/60" />
          <div
            id="staff-drawer"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Menu portal staf"
            className="absolute inset-y-0 left-0 w-[85vw] max-w-xs bg-navy shadow-2xl animate-in slide-in-from-left duration-200 motion-reduce:animate-none"
          >
            <button
              type="button"
              onClick={close}
              aria-label="Tutup menu"
              className="absolute right-2 top-4 flex min-h-11 min-w-11 items-center justify-center rounded-xl text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sabbath"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <NavContent {...props} onSelect={select} />
          </div>
        </div>
      )}
    </>
  );
}
