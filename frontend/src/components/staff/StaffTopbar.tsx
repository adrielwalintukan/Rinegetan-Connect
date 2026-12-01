"use client";

import React, { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Bell, ChevronDown, ExternalLink, KeyRound, LogOut, Menu, Search, X } from "lucide-react";
import { AdventistSymbol } from "@/components/identity/AdventistSymbol";
import { initialsFromEmail, relativeTime, searchIndex, unreadCount, type SearchEntry, type StaffNotification } from "@/lib/staff/portal-header";
import type { TabType } from "./StaffDashboard";

const NOTIFICATION_SEEN_KEY = "rc_staff_notif_seen";
const SEEN_EVENT = "rc-staff-notif-seen";
const readSeen = () => { try { return localStorage.getItem(NOTIFICATION_SEEN_KEY); } catch { return null; } };
const subscribeSeen = (notify: () => void) => {
  window.addEventListener("storage", notify);
  window.addEventListener(SEEN_EVENT, notify);
  return () => { window.removeEventListener("storage", notify); window.removeEventListener(SEEN_EVENT, notify); };
};
const iconButton = "relative flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy motion-reduce:transition-none";
const popover = "z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-navy-900/10";
const popoverBelow = "absolute right-0 top-full mt-2";

/** Closes a popover on outside pointer-down or Escape, returning focus to its trigger. */
function useDismiss(open: boolean, close: () => void, root: React.RefObject<HTMLElement | null>, trigger: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) close(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { close(); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open, close, root, trigger]);
}

interface SearchBoxProps { index: SearchEntry[]; onSelect: (entry: SearchEntry) => void; autoFocus?: boolean; inputRef?: React.RefObject<HTMLInputElement | null> }

/** WAI-ARIA combobox: arrows move, Enter opens, Escape clears. */
function SearchBox({ index, onSelect, autoFocus, inputRef }: SearchBoxProps) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const results = useMemo(() => searchIndex(index, query, 8), [index, query]);
  const open = focused && query.trim().length > 0;
  const choose = (entry: SearchEntry | undefined) => { if (!entry) return; onSelect(entry); setQuery(""); setActive(0); };
  return (
    <div className="relative w-full">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Cari menu dan konten portal"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${id}-${active}` : undefined}
        autoFocus={autoFocus}
        value={query}
        placeholder="Cari menu, pengumuman, jadwal…"
        onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 120)}
        onChange={(event) => { setQuery(event.target.value); setActive(0); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setActive((value) => Math.min(value + 1, results.length - 1)); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setActive((value) => Math.max(value - 1, 0)); }
          else if (event.key === "Enter") { event.preventDefault(); choose(results[active]); }
          else if (event.key === "Escape" && query) { event.stopPropagation(); setQuery(""); }
        }}
        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-16 text-sm text-navy placeholder:text-slate-400 focus:border-navy-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy/15 [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[0.6875rem] text-slate-500 md:block" aria-hidden="true">Ctrl K</kbd>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Hasil pencarian" className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[min(24rem,70vh)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-navy-900/10 staff-scroll-light">
          {results.length === 0 ? (
            <li className="px-3 py-4 text-sm text-slate-500" role="option" aria-selected="false" aria-disabled="true">Tidak ada yang cocok dengan “{query.trim()}”.</li>
          ) : results.map((entry, i) => (
            <li
              key={entry.key}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(event) => { event.preventDefault(); choose(entry); }}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${i === active ? "bg-navy-50" : ""}`}
            >
              <span className="w-28 shrink-0 truncate text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-500">{entry.group}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-navy">{entry.label}</span>
                {entry.hint && <span className="block truncate text-xs text-slate-500">{entry.hint}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface StaffTopbarProps {
  title: string;
  role: "admin" | "editor";
  userEmail: string;
  index: SearchEntry[];
  notifications: StaffNotification[];
  onSelectTab: (id: TabType) => void;
  onOpenMenu: () => void;
  menuOpen: boolean;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
}

export function StaffTopbar({ title, role, userEmail, index, notifications, onSelectTab, onOpenMenu, menuOpen, menuButtonRef }: StaffTopbarProps) {
  const [mobileSearch, setMobileSearch] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  // Server render has no storage, so the first paint counts everything as unseen and hydrates to the stored time.
  const lastSeen = useSyncExternalStore(subscribeSeen, readSeen, () => null);
  const [seenBeforeOpen, setSeenBeforeOpen] = useState<string | null>(null);
  const desktopInput = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const bellRoot = useRef<HTMLDivElement>(null);
  const bellButton = useRef<HTMLButtonElement>(null);
  const profileRoot = useRef<HTMLDivElement>(null);
  const profileButton = useRef<HTMLButtonElement>(null);
  const closeBell = React.useCallback(() => setBellOpen(false), []);
  const closeProfile = React.useCallback(() => setProfileOpen(false), []);
  useDismiss(bellOpen, closeBell, bellRoot, bellButton);
  useDismiss(profileOpen, closeProfile, profileRoot, profileButton);

  // Ctrl/Cmd+K focuses search (opens the search sheet on phones).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.matchMedia("(min-width: 768px)").matches) desktopInput.current?.focus();
        else setMobileSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!mobileSearch) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setMobileSearch(false); searchButton.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileSearch]);

  const unread = unreadCount(notifications, lastSeen);
  const toggleBell = () => {
    setProfileOpen(false);
    if (!bellOpen) {
      const now = new Date().toISOString();
      try { localStorage.setItem(NOTIFICATION_SEEN_KEY, now); } catch {}
      // Dots keep the state from before opening; the badge clears because the list has been seen.
      setSeenBeforeOpen(lastSeen);
      window.dispatchEvent(new Event(SEEN_EVENT));
    }
    setBellOpen(!bellOpen);
  };
  const select = (entry: SearchEntry) => { setMobileSearch(false); onSelectTab(entry.tab); };
  const initials = initialsFromEmail(userEmail);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div className="flex h-16 items-center gap-1 px-2 sm:gap-2 sm:px-4 lg:px-8">
        <button ref={menuButtonRef} type="button" onClick={onOpenMenu} aria-label="Buka menu" aria-expanded={menuOpen} aria-controls="staff-drawer" className={`${iconButton} lg:hidden`}>
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2 md:hidden">
          <AdventistSymbol className="h-7 w-7 shrink-0 text-navy" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-navy">{title}</p>
            <p className="truncate text-[0.6875rem] text-slate-500">Portal Staff</p>
          </div>
        </div>
        <div className="hidden min-w-0 flex-1 md:block md:max-w-md">
          <SearchBox index={index} onSelect={select} inputRef={desktopInput} />
        </div>

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <button ref={searchButton} type="button" onClick={() => setMobileSearch(true)} aria-label="Cari" className={`${iconButton} md:hidden`}>
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>

          <div ref={bellRoot} className="relative">
            <button
              ref={bellButton}
              type="button"
              onClick={toggleBell}
              aria-expanded={bellOpen}
              aria-haspopup="true"
              aria-label={unread > 0 ? `Notifikasi, ${unread} belum dilihat` : "Notifikasi"}
              className={iconButton}
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unread > 0 && (
                <span aria-hidden="true" className="absolute right-1.5 top-1.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-red-600 px-1 text-[0.625rem] font-bold leading-none text-white ring-2 ring-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </button>
            {bellOpen && (
              <div className={`${popover} fixed inset-x-2 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96`}>
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <p className="text-sm font-bold text-navy">Notifikasi</p>
                  <span className="text-xs text-slate-500">{notifications.length} perlu ditindaklanjuti</span>
                </div>
                {notifications.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-slate-500">Tidak ada yang perlu ditindaklanjuti.</p>
                ) : (
                  <ul className="max-h-[min(26rem,65vh)] divide-y divide-slate-100 overflow-y-auto staff-scroll-light">
                    {notifications.map((item) => (
                      <li key={item.key}>
                        <button type="button" onClick={() => { setBellOpen(false); onSelectTab(item.tab); }} className="flex min-h-11 w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none motion-reduce:transition-none">
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${seenBeforeOpen && Date.parse(item.at) <= Date.parse(seenBeforeOpen) ? "bg-slate-300" : "bg-sabbath-500"}`} aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-navy">{item.title}</span>
                            {item.detail && <span className="block truncate text-xs text-slate-600">{item.detail}</span>}
                            <span className="mt-0.5 block text-[0.6875rem] text-slate-500">{relativeTime(item.at)}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div ref={profileRoot} className="relative">
            <button
              ref={profileButton}
              type="button"
              onClick={() => { setBellOpen(false); setProfileOpen((open) => !open); }}
              aria-expanded={profileOpen}
              aria-haspopup="true"
              aria-label={`Akun ${userEmail}`}
              className="flex min-h-11 items-center gap-2 rounded-xl px-1.5 transition hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:px-2 motion-reduce:transition-none"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white" aria-hidden="true">{initials}</span>
              <span className="hidden min-w-0 text-left lg:block">
                <span className="block max-w-[11rem] truncate text-sm font-semibold text-navy">{userEmail}</span>
                <span className="block text-[0.6875rem] capitalize text-slate-500">{role}</span>
              </span>
              <ChevronDown className="hidden h-4 w-4 text-slate-400 lg:block" aria-hidden="true" />
            </button>
            {profileOpen && (
              <div className={`${popover} ${popoverBelow} w-72`}>
                <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white" aria-hidden="true">{initials}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy" title={userEmail}>{userEmail}</p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[0.6875rem] font-bold uppercase ${role === "admin" ? "bg-sabbath-100 text-sabbath-700" : "bg-emerald-100 text-emerald-800"}`}>{role}</span>
                  </div>
                </div>
                <div className="p-1.5">
                  <a href="/" target="_blank" rel="noopener" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-navy">
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />Lihat situs publik
                  </a>
                  <a href="/staff/update-password" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-navy">
                    <KeyRound className="h-4 w-4" aria-hidden="true" />Ganti password
                  </a>
                  <form action="/auth/signout" method="post">
                    <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50">
                      <LogOut className="h-4 w-4" aria-hidden="true" />Keluar
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileSearch && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Pencarian">
          <button type="button" tabIndex={-1} aria-label="Tutup pencarian" onClick={() => setMobileSearch(false)} className="absolute inset-0 h-full w-full bg-navy-900/50" />
          <div className="relative flex items-center gap-2 bg-white p-2 shadow-lg">
            <SearchBox index={index} onSelect={select} autoFocus />
            <button type="button" onClick={() => { setMobileSearch(false); searchButton.current?.focus(); }} aria-label="Tutup pencarian" className={iconButton}>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
