"use client";

import React, { useCallback, useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  BookOpen,
  Calendar,
  Clock,
  History,
  HeartHandshake,
  HandHeart,
  DoorOpen,
  Plus,
  Image as ImageIcon,
  LayoutTemplate,
  Users,
  MessageCircle,
  LayoutDashboard,
  ClipboardList,
  UsersRound,
  ShieldCheck,
} from "lucide-react";
import { Modal, MODAL_BACKDROP } from "@/components/ui/modal";
import { announcementSources } from "@/lib/staff/announcement-sources.mjs";
import { CourseManager } from "./CourseManager";
import type { Course, CourseImport, CourseLesson } from "@/types/courses";
import { ContentFilterBar } from "./ContentFilterBar";
import { ContentTable, type ContentItem } from "./ContentTable";
import { ContentMutationDialog } from "./ContentMutationDialog";
import { DeleteConfirmationDialog } from "./DeleteConfirmationDialog";
import { AuditLogViewer, type AuditEntry } from "./AuditLogViewer";
import { MediaManager } from "./MediaManager";
import { SectionMediaManager } from "./SectionMediaManager";
import { StaffManager, type StaffMember, type StaffRoleOption } from "./StaffManager";
import { AccessMatrix, type AccessData } from "./AccessMatrix";
import { StudyInterestManager } from "./StudyInterestManager";
import { PastoralRetentionPanel, PrayerRequestManager, VisitManager } from "./PastoralManagers";
import type { PastoralCounts, PrayerRequest, StudyInterestLead, VisitSubmission } from "@/types/forms";
import { StaffSidebar } from "./StaffSidebar";
import { StaffTopbar } from "./StaffTopbar";
import { buildSearchIndex, buildStaffNotifications } from "@/lib/staff/portal-header";
import { DashboardOverview } from "./DashboardOverview";
import { WorshipServiceManager } from "./WorshipServiceManager";
import { PushDeliveryPanel } from "./PushDeliveryPanel";
import { WhatsAppManager, type WhatsAppFailure, type WhatsAppRecipient, type WhatsAppSettings } from "./WhatsAppManager";
import { ServantManager } from "./ServantManager";
import type { ChurchAssignment, ChurchPerson } from "@/types/church";
import type { WorshipService } from "@/lib/worship/services";
import { witaToday, type DashboardStats } from "@/lib/staff/dashboard-stats";
import { STAFF_DEVICE_KEY } from "@/lib/analytics/page-view";
import type { ContentStatus } from "@/types/content";
import type { MediaAsset, MediaAlbum } from "@/types/media";
import type { SiteSectionMediaMap } from "@/lib/public/queries";
import { clientErrorMessage } from "@/lib/api/errors";
import { can, ENTITY_MODULE, TAB_PERMISSION } from "@/lib/staff/permissions";

interface StaffDashboardProps {
  userEmail: string;
  /** Rights from my_permissions(); they decide which menus and buttons show. */
  permissions: string[];
  roleName: string;
  initialAnnouncements: ContentItem[];
  initialEvents: ContentItem[];
  initialSchedules: ContentItem[];
  initialAuditLogs: AuditEntry[];
  auditLogsError?: string | null;
  initialMediaAssets?: MediaAsset[];
  initialMediaAlbums?: MediaAlbum[];
  initialSectionMedia?: SiteSectionMediaMap;
  currentUserId: string;
  initialStaff?: StaffMember[] | null;
  /** Roles for the Kelola Staf dropdowns. */
  staffRoles?: StaffRoleOption[];
  /** The signed-in account is a Superadmin. */
  isSuperadmin?: boolean;
  /** Hak Akses tab data; null when it could not be read. */
  initialAccess?: AccessData | null;
  initialTab?: TabType;
  initialCourses?: Course[];
  initialCourseLessons?: CourseLesson[];
  initialCourseImports?: CourseImport[];
  courseImportsError?: string | null;
  coursesError?: string | null;
  initialStudyInterest?: StudyInterestLead[];
  studyInterestError?: string | null;
  initialPrayerRequests?: PrayerRequest[];
  prayerRequestsError?: string | null;
  initialVisits?: VisitSubmission[];
  visitsError?: string | null;
  initialPastoralAccessLogs?: AuditEntry[];
  expiredPastoralCounts?: PastoralCounts | null;
  expiredPastoralError?: string | null;
  dashboardStats?: DashboardStats | null;
  initialWorshipServices?: WorshipService[];
  worshipServicesError?: string | null;
  initialChurchPeople?: ChurchPerson[];
  initialChurchAssignments?: ChurchAssignment[];
  churchError?: string | null;
  initialWhatsAppSettings?: WhatsAppSettings | null;
  initialWhatsAppRecipients?: WhatsAppRecipient[];
  initialWhatsAppFailures?: WhatsAppFailure[];
  whatsAppError?: string | null;
}

export type TabType =
  | "dashboard"
  | "courses"
  | "announcements"
  | "events"
  | "schedules"
  | "worship"
  | "servants"
  | "media"
  | "banners"
  | "audit"
  | "interest"
  | "prayer"
  | "visit"
  | "push"
  | "staff"
  | "akses"
  | "whatsapp";

const ALL_TABS: { id: TabType; label: string; icon: typeof Bell }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "courses", label: "Pelajari Alkitab", icon: BookOpen },
  { id: "announcements", label: "Pengumuman", icon: Bell },
  { id: "events", label: "Kegiatan", icon: Calendar },
  { id: "schedules", label: "Jadwal Rutin", icon: Clock },
  { id: "worship", label: "Jadwal Pelayanan", icon: ClipboardList },
  { id: "servants", label: "Pelayan Jemaat", icon: UsersRound },
  { id: "media", label: "Media & Galeri", icon: ImageIcon },
  { id: "banners", label: "Banner Halaman", icon: LayoutTemplate },
  { id: "push", label: "Notifikasi Jemaat", icon: BellRing },
  { id: "interest", label: "Minat belajar", icon: HeartHandshake },
  { id: "prayer", label: "Doa", icon: HandHeart },
  { id: "visit", label: "Kunjungan", icon: DoorOpen },
  { id: "audit", label: "Log Audit", icon: History },
  { id: "staff", label: "Kelola Staff", icon: Users },
  { id: "akses", label: "Hak Akses", icon: ShieldCheck },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
];

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  userEmail,
  permissions,
  roleName,
  initialAnnouncements,
  initialEvents,
  initialSchedules,
  initialAuditLogs,
  auditLogsError,
  initialMediaAssets = [],
  initialMediaAlbums = [],
  initialSectionMedia = {},
  currentUserId,
  initialStaff = [],
  staffRoles = [],
  isSuperadmin = false,
  initialAccess = null,
  initialTab,
  initialCourses = [],
  initialCourseLessons = [],
  initialCourseImports = [],
  courseImportsError,
  coursesError,
  initialStudyInterest = [],
  studyInterestError,
  initialPrayerRequests = [],
  prayerRequestsError,
  initialVisits = [],
  visitsError,
  initialPastoralAccessLogs = [],
  expiredPastoralCounts,
  expiredPastoralError,
  dashboardStats,
  initialWorshipServices = [],
  worshipServicesError,
  initialChurchPeople = [],
  initialChurchAssignments = [],
  churchError,
  initialWhatsAppSettings = null,
  initialWhatsAppRecipients = [],
  initialWhatsAppFailures = [],
  whatsAppError,
}) => {
  const router = useRouter();
  const may = (code: string) => can(permissions, code);
  const tabs = ALL_TABS.filter((tab) => may(TAB_PERMISSION[tab.id]));
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    // Every account has the dashboard, so a tab it may not open falls back there.
    const validTabs = tabs.map((tab) => tab.id);
    if (initialTab && validTabs.includes(initialTab)) return initialTab;
    if (typeof window !== "undefined") {
      const urlTab = new URLSearchParams(window.location.search).get("tab") as TabType;
      if (urlTab && validTabs.includes(urlTab)) return urlTab;
      try {
        const savedTab = localStorage.getItem("staff_active_tab") as TabType;
        if (savedTab && validTabs.includes(savedTab)) return savedTab;
      } catch {}
    }
    return "dashboard";
  });

  const handleTabChange = (tabId: TabType) => {
    if (!tabs.some((tab) => tab.id === tabId)) return;
    if (tabId === "audit") router.refresh();
    setActiveTab(tabId);
    setCurrentFilter("all");
    setSearchQuery("");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tabId);
      window.history.replaceState({}, "", url.toString());
      try {
        localStorage.setItem("staff_active_tab", tabId);
      } catch {}
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const urlTab = url.searchParams.get("tab") as TabType;
      if (urlTab !== activeTab) {
        url.searchParams.set("tab", activeTab);
        window.history.replaceState({}, "", url.toString());
      }
      try {
        localStorage.setItem("staff_active_tab", activeTab);
      } catch {}
    }
  }, [activeTab]);

  // This device belongs to staff: the public page-view counter skips it.
  useEffect(() => {
    try {
      localStorage.setItem(STAFF_DEVICE_KEY, "1");
    } catch {}
  }, []);

  const [currentFilter, setCurrentFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Data states
  const [announcements, setAnnouncements] = useState<ContentItem[]>(initialAnnouncements);
  const [events, setEvents] = useState<ContentItem[]>(initialEvents);
  const [services, setServices] = useState(initialWorshipServices);
  const [picker, setPicker] = useState<"choose" | "source" | null>(null);
  const { linked, available } = announcementSources(events, services, permissions);
  const [schedules, setSchedules] = useState<ContentItem[]>(initialSchedules);
  const [sectionMedia, setSectionMedia] = useState<SiteSectionMediaMap>(initialSectionMedia);

  // Dialog states
  const [isMutationOpen, setIsMutationOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<ContentItem | null>(null);

  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Get current active items
  const getCurrentItems = (): ContentItem[] => {
    switch (activeTab) {
      case "announcements":
        return [...announcements, ...linked];
      case "events":
        return events;
      case "schedules":
        return schedules;
      default:
        return [];
    }
  };

  const updateCurrentItems = (updater: (prev: ContentItem[]) => ContentItem[]) => {
    switch (activeTab) {
      case "announcements":
        setAnnouncements(updater);
        break;
      case "events":
        setEvents(updater);
        break;
      case "schedules":
        setSchedules(updater);
        break;
    }
  };

  // Filter items
  const currentItems = getCurrentItems();
  const filteredItems = currentItems.filter((item) => {
    // Status filter
    if (currentFilter !== "all" && item.status !== currentFilter) {
      return false;
    }
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const title = (item.title || item.name || "").toLowerCase();
      const slug = item.slug.toLowerCase();
      return title.includes(q) || slug.includes(q);
    }
    return true;
  });

  const counts = {
    all: currentItems.length,
    draft: currentItems.filter((i) => i.status === "draft").length,
    published: currentItems.filter((i) => i.status === "published").length,
    archived: currentItems.filter((i) => i.status === "archived").length,
  };

  const toggleAnnouncement = async (item: ContentItem, announce: boolean) => {
    const entityType = item.source;
    if (!entityType || !may(`${ENTITY_MODULE[entityType]}.kelola`)) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/staff/content/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, id: item.id, data: { announce } }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (entityType === "events") setEvents(rows => rows.map(row => row.id === item.id ? json.data : row));
      else setServices(rows => rows.map(row => row.id === item.id ? json.data : row));
      setPicker(null);
      showNotification("success", announce ? "Ditambahkan ke pengumuman" : "Dicabut dari pengumuman");
      router.refresh();
    } catch (err) {
      showNotification("error", clientErrorMessage(err, "Gagal mengubah pengumuman"));
    } finally {
      setIsLoading(false);
    }
  };

  // Handle status update
  const handleStatusChange = async (id: string, newStatus: ContentStatus) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/staff/content/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: activeTab,
          id,
          status: newStatus,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Gagal memperbarui status");
      }

      updateCurrentItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...json.data, status: newStatus } : item))
      );

      router.refresh();

      showNotification("success", `Status berhasil diubah menjadi ${newStatus}`);
    } catch (err) {
      showNotification("error", clientErrorMessage(err, "Terjadi kesalahan"));
    } finally {
      setIsLoading(false);
    }
  };

  // Handle save (create or update)
  const handleSave = async (formData: Record<string, unknown>, savedId?: string) => {
    // savedId: the dialog retrying after a contacts failure; update that row instead of creating another.
    const itemId = savedId ?? editingItem?.id;
    setIsLoading(true);
    try {
      const res = await fetch("/api/staff/content/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: activeTab,
          id: itemId || null,
          data: formData,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan konten");
      }

      const savedItem = json.data as ContentItem;

      if (itemId) {
        updateCurrentItems((prev) =>
          prev.map((item) => (item.id === itemId ? { ...item, ...savedItem } : item))
        );
        showNotification("success", "Konten berhasil diperbarui");
      } else {
        updateCurrentItems((prev) => [savedItem, ...prev]);
        showNotification("success", "Konten baru berhasil ditambahkan");
      }

      // The dialog closes itself (clearing editingItem); resetting here would remount it and lose a contact-save error.
      router.refresh();
      return savedItem.id;
    } catch (err) {
      showNotification("error", clientErrorMessage(err, "Gagal menyimpan"));
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // Handle permanent delete
  const handleDeleteConfirm = async (reason: string) => {
    if (!deletingItem) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/staff/content/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: activeTab,
          id: deletingItem.id,
          reason,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Gagal menghapus konten");
      }

      updateCurrentItems((prev) => prev.filter((item) => item.id !== deletingItem.id));

      router.refresh();

      showNotification("success", "Konten berhasil dihapus permanen");
      setDeletingItem(null);
    } catch (err) {
      showNotification("error", clientErrorMessage(err, "Gagal menghapus"));
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // Pastoral rows are only loaded for their right, so the counts are zero without it.
  const badges: Partial<Record<TabType, number>> = {
    interest: initialStudyInterest.filter((row) => row.status === "new").length,
    prayer: initialPrayerRequests.filter((row) => row.status === "new").length,
    visit: initialVisits.filter((row) => row.status === "new").length,
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), [setMenuOpen]);
  // Both are cheap (a few hundred rows at most), so they are rebuilt on render.
  const searchEntries = buildSearchIndex({
    tabs: tabs.map(({ id, label }) => ({ id, label })),
    sources: { announcements, events, schedules, courses: initialCourses, lessons: initialCourseLessons, worship: services },
  });
  const notifications = buildStaffNotifications({
    permissions, prayer: initialPrayerRequests, visits: initialVisits, interest: initialStudyInterest, imports: initialCourseImports, worship: services, today: witaToday(),
  });
  const activeLabel = tabs.find((t) => t.id === activeTab)?.label ?? "Portal Staff";

  return (
    <div className="min-h-screen bg-slate-50 pb-20 lg:pl-64">
      <StaffSidebar tabs={tabs} activeTab={activeTab} onSelect={handleTabChange} badges={badges} open={menuOpen} onClose={closeMenu} menuButton={menuButton} />
      <StaffTopbar
        title={activeLabel}
        roleName={roleName}
        userEmail={userEmail}
        index={searchEntries}
        notifications={notifications}
        onSelectTab={handleTabChange}
        onOpenMenu={() => setMenuOpen(true)}
        menuOpen={menuOpen}
        menuButtonRef={menuButton}
      />

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6 lg:px-8 lg:pt-8">
        {/* Toast notification banner */}
        {notification && (
          <div
            className={`mb-6 flex items-center justify-between rounded-xl p-3 text-xs font-semibold shadow-sm ${
              notification.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-800 border border-red-200"
            }`}
          >
            <span>{notification.message}</span>
            <button
              onClick={() => setNotification(null)}
              aria-label="Tutup pemberitahuan"
              className="min-h-11 min-w-11 text-xs opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-navy sm:text-2xl">{activeLabel}</h1>

          {/* Create Button (only for content tabs) */}
          {activeTab !== "dashboard" && activeTab !== "worship" && activeTab !== "servants" && activeTab !== "courses" && activeTab !== "audit" && activeTab !== "media" && activeTab !== "banners" && activeTab !== "push" && activeTab !== "staff" && activeTab !== "akses" && activeTab !== "whatsapp" && activeTab !== "interest" && activeTab !== "prayer" && activeTab !== "visit" && (may(`${ENTITY_MODULE[activeTab]}.kelola`) || (activeTab === "announcements" && may("ibadah.kelola"))) && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                if (activeTab === "announcements") setPicker("choose");
                else setIsMutationOpen(true);
              }}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-white shadow-sm transition hover:bg-navy/90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah {tabs.find((t) => t.id === activeTab)?.label}</span>
            </button>
          )}
        </div>

        {/* Tab Content Section */}
        <div className="mt-6">
          {activeTab === "dashboard" ? (
            <DashboardOverview
              permissions={permissions}
              announcements={announcements}
              events={events}
              schedules={schedules}
              courses={initialCourses}
              prayer={initialPrayerRequests}
              visits={initialVisits}
              interest={initialStudyInterest}
              stats={dashboardStats}
              worship={services}
              onOpenTab={handleTabChange}
            />
          ) : activeTab === "worship" ? (
            <WorshipServiceManager initialServices={services} setServices={setServices} permissions={permissions} error={worshipServicesError} onNotification={showNotification} mediaAssets={initialMediaAssets} />
          ) : activeTab === "push" ? (
            <PushDeliveryPanel />
          ) : activeTab === "servants" ? (
            <ServantManager people={initialChurchPeople} assignments={initialChurchAssignments} photos={initialMediaAssets} permissions={permissions} error={churchError} onNotification={showNotification} />
          ) : activeTab === "courses" ? (
            <CourseManager courses={initialCourses} lessons={initialCourseLessons} permissions={permissions} onNotification={showNotification} error={coursesError} imports={initialCourseImports} importsError={courseImportsError} />
          ) : activeTab === "interest" ? (
            may("pastoral.minat") ? <StudyInterestManager canDelete={may("pastoral.bersihkan")} canSend={may("hak_akses.kelola")} leads={initialStudyInterest} error={studyInterestError} /> : null
          ) : activeTab === "prayer" ? (
            may("pastoral.doa") ? <PrayerRequestManager canDelete={may("pastoral.bersihkan")} canSend={may("hak_akses.kelola")} rows={initialPrayerRequests} error={prayerRequestsError} /> : null
          ) : activeTab === "visit" ? (
            may("pastoral.kunjungan") ? <VisitManager canDelete={may("pastoral.bersihkan")} canSend={may("hak_akses.kelola")} rows={initialVisits} error={visitsError} /> : null
          ) : activeTab === "whatsapp" ? (
            may("hak_akses.kelola") ? <WhatsAppManager initialSettings={initialWhatsAppSettings} initialRecipients={initialWhatsAppRecipients} initialFailures={initialWhatsAppFailures} error={whatsAppError} onNotification={showNotification} /> : null
          ) : activeTab === "audit" ? (
            may("audit.lihat") ? <>
              {may("pastoral.bersihkan") && <PastoralRetentionPanel counts={expiredPastoralCounts} error={expiredPastoralError} accessLogs={initialPastoralAccessLogs} />}
              <AuditLogViewer logs={initialAuditLogs} error={auditLogsError} />
            </> : null
          ) : activeTab === "staff" ? (
            may("staf.kelola") ? (
              initialStaff === null ? (
                <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  Daftar staf belum dapat dimuat. Silakan muat ulang halaman.
                </p>
              ) : (
                <StaffManager
                  initialStaff={initialStaff}
                  currentUserId={currentUserId}
                  roles={staffRoles}
                  isSuperadmin={isSuperadmin}
                  onNotification={showNotification}
                />
              )
            ) : null
          ) : activeTab === "akses" ? (
            may("hak_akses.kelola") ? (
              initialAccess ? (
                <AccessMatrix roles={initialAccess.roles} permissions={initialAccess.permissions} matrix={initialAccess.matrix} />
              ) : (
                <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  Data hak akses belum dapat dimuat. Muat ulang halaman.
                </p>
              )
            ) : null
          ) : activeTab === "media" ? (
            <MediaManager
              initialAssets={initialMediaAssets}
              initialAlbums={initialMediaAlbums}
              permissions={permissions}
              userEmail={userEmail}
              onNotification={showNotification}
            />
          ) : activeTab === "banners" ? (
            <SectionMediaManager
              initialSectionMedia={sectionMedia}
              sectionMedia={sectionMedia}
              onSectionMediaChange={setSectionMedia}
              mediaAssets={initialMediaAssets}
              mediaAlbums={initialMediaAlbums}
              canEdit={may("media.kelola")}
            />
          ) : (
            <div className="space-y-4">
              <ContentFilterBar
                currentFilter={currentFilter}
                onFilterChange={setCurrentFilter}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                counts={counts}
              />

              <ContentTable
                items={filteredItems}
                resetKey={`${activeTab}|${currentFilter}|${searchQuery}`}
                onRevoke={item => toggleAnnouncement(item, false)}
                permissions={permissions}
                onNotification={showNotification}
                entityType={activeTab}
                onStatusChange={handleStatusChange}
                onEdit={(item) => {
                  setEditingItem(item);
                  setIsMutationOpen(true);
                }}
                onDeletePrompt={(item) => {
                  setDeletingItem(item);
                  setIsDeleteOpen(true);
                }}
                isLoading={isLoading}
              />
            </div>
          )}
        </div>
      </main>

      {picker && activeTab === "announcements" && (
        <Modal isOpen label="Tambah pengumuman" onClose={() => setPicker(null)} className={MODAL_BACKDROP}>
          <div className="max-h-[85vh] w-full max-w-lg space-y-3 overflow-auto rounded-2xl bg-white p-6 text-navy">
            <h2 className="text-xl font-bold">Tambah pengumuman</h2>
            {picker === "choose" ? (
              <>
                {may("konten.kelola") && (
                  <button className="w-full rounded-xl bg-navy p-4 font-semibold text-white"
                    onClick={() => { setPicker(null); setIsMutationOpen(true); }}>Tulis pengumuman baru</button>
                )}
                <button className="w-full rounded-xl border p-4 font-semibold" onClick={() => setPicker("source")}>
                  Ambil dari Kegiatan / Jadwal Ibadah
                </button>
              </>
            ) : (
              <>
                <p className="text-sm">Pilih satu jadwal Terbit untuk langsung mengumumkannya.</p>
                {!available.length && <p>Belum ada jadwal yang bisa diumumkan.</p>}
                {available.map((item: ContentItem) => (
                  <button key={`${item.source}-${item.id}`} disabled={isLoading} onClick={() => toggleAnnouncement(item, true)}
                    className="block w-full rounded-xl border p-3 text-left hover:bg-slate-50">
                    <span className="block text-xs text-slate-600">{item.kind} · {item.when}</span>
                    <strong>{item.title}</strong>
                  </button>
                ))}
              </>
            )}
            <button className="min-h-11 font-semibold" onClick={() => setPicker(null)}>Batal</button>
          </div>
        </Modal>
      )}

      {/* Dialogs */}
      {activeTab !== "dashboard" && activeTab !== "worship" && activeTab !== "servants" && activeTab !== "courses" && activeTab !== "audit" && activeTab !== "media" && activeTab !== "banners" && activeTab !== "push" && activeTab !== "staff" && activeTab !== "akses" && activeTab !== "whatsapp" && activeTab !== "interest" && activeTab !== "prayer" && activeTab !== "visit" && (
        <ContentMutationDialog
          key={`${activeTab}_${editingItem?.id || "new"}`}
          isOpen={isMutationOpen}
          onClose={() => {
            setIsMutationOpen(false);
            setEditingItem(null);
          }}
          onSave={handleSave}
          canManageContacts={may("konten.kelola")}
          entityType={activeTab}
          initialData={editingItem}
          mediaAssets={initialMediaAssets}
          isSaving={isLoading}
        />
      )}

      {activeTab !== "dashboard" && activeTab !== "worship" && activeTab !== "servants" && activeTab !== "courses" && activeTab !== "audit" && activeTab !== "media" && activeTab !== "banners" && activeTab !== "push" && activeTab !== "staff" && activeTab !== "akses" && activeTab !== "whatsapp" && activeTab !== "interest" && activeTab !== "prayer" && activeTab !== "visit" && (
        <DeleteConfirmationDialog
          isOpen={isDeleteOpen}
          onClose={() => {
            setIsDeleteOpen(false);
            setDeletingItem(null);
          }}
          onConfirm={handleDeleteConfirm}
          itemTitle={deletingItem ? deletingItem.title || deletingItem.name || "" : ""}
          entityName={tabs.find((t) => t.id === activeTab)?.label || "Konten"}
          isDeleting={isLoading}
        />
      )}
    </div>
  );
};
