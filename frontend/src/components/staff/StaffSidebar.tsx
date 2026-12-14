"use client";

import React, { useEffect, useRef } from "react";
import { X, type LucideIcon } from "lucide-react";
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
  badges?: Partial<Record<TabType, number>>;
  /** Phone/tablet drawer state; the menu button lives in StaffTopbar. */
  open: boolean;
  onClose: () => void;
  menuButton: React.RefObject<HTMLButtonElement | null>;
}

const GROUPS: { label: string; ids: TabType[] }[] = [
  { label: "Ringkasan", ids: ["dashboard"] },
  { label: "Konten", ids: ["announcements", "events", "schedules", "worship", "servants", "courses", "push"] },
  { label: "Media", ids: ["media", "banners"] },
  { label: "Jemaat", ids: ["interest", "prayer", "visit"] },
  { label: "Pengaturan", ids: ["audit", "staff", "akses", "whatsapp"] },
];

function NavContent({ tabs, activeTab, onSelect, badges = {} }: Pick<StaffSidebarProps, "tabs" | "activeTab" | "onSelect" | "badges">) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5">
        <AdventistSymbol className="h-9 w-9 shrink-0 text-white" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">GMAHK Rinegetan</p>
          <p className="truncate text-xs text-navy-200">Portal Staff</p>
        </div>
      </div>

      <nav aria-label="Menu portal staff" className="staff-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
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
    </div>
  );
}

export function StaffSidebar({ open, onClose, menuButton, ...nav }: StaffSidebarProps) {
  const panel = useRef<HTMLDivElement>(null);

  const close = () => {
    onClose();
    menuButton.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    (panel.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? panel.current?.querySelector<HTMLElement>("button"))?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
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
  }, [open, onClose, menuButton]);

  const select = (id: TabType) => {
    nav.onSelect(id);
    if (open) close();
  };

  return (
    <>
      {/* Desktop: fixed sidebar. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-navy lg:block">
        <NavContent {...nav} onSelect={select} />
      </aside>

      {/* Phones and tablets: drawer opened from the top bar. */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Tutup menu" tabIndex={-1} onClick={close} className="absolute inset-0 h-full w-full bg-navy-900/60" />
          <div
            id="staff-drawer"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Menu portal staff"
            className="absolute inset-y-0 left-0 w-[85vw] max-w-xs bg-navy shadow-2xl animate-in slide-in-from-left duration-200 motion-reduce:animate-none"
          >
            <button
              type="button"
              onClick={close}
              aria-label="Tutup menu"
              className="absolute right-2 top-2.5 z-10 flex min-h-11 min-w-11 items-center justify-center rounded-xl text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sabbath"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <NavContent {...nav} onSelect={select} />
          </div>
        </div>
      )}
    </>
  );
}
