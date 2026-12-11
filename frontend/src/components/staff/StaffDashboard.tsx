"use client";

import React, { useCallback, useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Calendar,
  Clock,
  Building,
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
} from "lucide-react";
import { CourseManager } from "./CourseManager";
import type { Course, CourseImport, CourseLesson } from "@/types/courses";
import { ContentFilterBar } from "./ContentFilterBar";
import { ContentTable, type ContentItem } from "./ContentTable";
import { ContentMutationDialog } from "./ContentMutationDialog";
import { DeleteConfirmationDialog } from "./DeleteConfirmationDialog";
import { AuditLogViewer, type AuditEntry } from "./AuditLogViewer";
import { MediaManager } from "./MediaManager";
import { SectionMediaManager } from "./SectionMediaManager";
import { StaffManager, type StaffMember } from "./StaffManager";
import { StudyInterestManager } from "./StudyInterestManager";
import { PastoralRetentionPanel, PrayerRequestManager, VisitManager } from "./PastoralManagers";
import type { PastoralCounts, PrayerRequest, StudyInterestLead, VisitSubmission } from "@/types/forms";
import { StaffSidebar } from "./StaffSidebar";
import { StaffTopbar } from "./StaffTopbar";
import { buildSearchIndex, buildStaffNotifications } from "@/lib/staff/portal-header";
import { DashboardOverview } from "./DashboardOverview";
import { WorshipServiceManager } from "./WorshipServiceManager";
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

interface StaffDashboardProps {
  userEmail: string;
  role: "admin" | "editor";
  initialAnnouncements: ContentItem[];
  initialEvents: ContentItem[];
  initialSchedules: ContentItem[];
  initialDepartments: ContentItem[];
  initialAuditLogs: AuditEntry[];
  auditLogsError?: string | null;
  initialMediaAssets?: MediaAsset[];
  initialMediaAlbums?: MediaAlbum[];
  initialSectionMedia?: SiteSectionMediaMap;
  currentUserId: string;
  initialStaff?: StaffMember[];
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
  | "departments"
  | "servants"
  | "media"
  | "banners"
  | "audit"
  | "interest"
  | "prayer"
  | "visit"
  | "staff"
  | "whatsapp";

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  userEmail,
  role,
  initialAnnouncements,
  initialEvents,
  initialSchedules,
  initialDepartments,
  initialAuditLogs,
  auditLogsError,
  initialMediaAssets = [],
  initialMediaAlbums = [],
  initialSectionMedia = {},
  currentUserId,
  initialStaff = [],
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
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    const validTabs: TabType[] = [
      "dashboard",
      "courses",
      "announcements",
      "events",
      "schedules",
      "worship",
      "departments",
      "servants",
      "media",
      "banners",
      ...(role === "admin" ? (["interest", "prayer", "visit", "audit", "staff", "whatsapp"] as const) : []),
    ];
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
    if ((tabId === "staff" || tabId === "audit" || tabId === "interest" || tabId === "prayer" || tabId === "visit" || tabId === "whatsapp") && role !== "admin") return;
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
  const [schedules, setSchedules] = useState<ContentItem[]>(initialSchedules);
  const [departments, setDepartments] = useState<ContentItem[]>(initialDepartments);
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
        return announcements;
      case "events":
        return events;
      case "schedules":
        return schedules;
      case "departments":
        return departments;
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
      case "departments":
        setDepartments(updater);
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
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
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
  const handleSave = async (formData: Record<string, unknown>) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/staff/content/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: activeTab,
          id: editingItem?.id || null,
          data: formData,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan konten");
      }

      const savedItem = json.data as ContentItem;

      if (editingItem?.id) {
        updateCurrentItems((prev) =>
          prev.map((item) => (item.id === editingItem.id ? { ...item, ...savedItem } : item))
        );
        showNotification("success", "Konten berhasil diperbarui");
      } else {
        updateCurrentItems((prev) => [savedItem, ...prev]);
        showNotification("success", "Konten baru berhasil ditambahkan");
      }

      setEditingItem(null);
      router.refresh();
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

  const badges: Partial<Record<TabType, number>> = role === "admin" ? {
    interest: initialStudyInterest.filter((row) => row.status === "new").length,
    prayer: initialPrayerRequests.filter((row) => row.status === "new").length,
    visit: initialVisits.filter((row) => row.status === "new").length,
  } : {};

  const tabs = [
    { id: "dashboard" as TabType, label: "Dashboard", icon: LayoutDashboard },
    { id: "courses" as TabType, label: "Pelajari Alkitab", icon: BookOpen },
    { id: "announcements" as TabType, label: "Pengumuman", icon: Bell },
    { id: "events" as TabType, label: "Kegiatan", icon: Calendar },
    { id: "schedules" as TabType, label: "Jadwal Rutin", icon: Clock },
    { id: "worship" as TabType, label: "Jadwal Pelayanan", icon: ClipboardList },
    { id: "departments" as TabType, label: "Departemen", icon: Building },
    { id: "servants" as TabType, label: "Pelayan Jemaat", icon: UsersRound },
    { id: "media" as TabType, label: "Media & Galeri", icon: ImageIcon },
    { id: "banners" as TabType, label: "Banner Halaman", icon: LayoutTemplate },
    ...(role === "admin" ? [
      { id: "interest" as TabType, label: "Minat belajar", icon: HeartHandshake },
      { id: "prayer" as TabType, label: "Doa", icon: HandHeart },
      { id: "visit" as TabType, label: "Kunjungan", icon: DoorOpen },
      { id: "audit" as TabType, label: "Log Audit", icon: History },
      { id: "staff" as TabType, label: "Kelola Staff", icon: Users },
      { id: "whatsapp" as TabType, label: "WhatsApp", icon: MessageCircle },
    ] : []),
  ];

  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), [setMenuOpen]);
  // Both are cheap (a few hundred rows at most), so they are rebuilt on render.
  const searchEntries = buildSearchIndex({
    tabs: tabs.map(({ id, label }) => ({ id, label })),
    sources: { announcements, events, schedules, departments, courses: initialCourses, lessons: initialCourseLessons, worship: initialWorshipServices },
  });
  const notifications = buildStaffNotifications({
    role, prayer: initialPrayerRequests, visits: initialVisits, interest: initialStudyInterest, imports: initialCourseImports, worship: initialWorshipServices, today: witaToday(),
  });
  const activeLabel = tabs.find((t) => t.id === activeTab)?.label ?? "Portal Staff";

  return (
    <div className="min-h-screen bg-slate-50 pb-20 lg:pl-64">
      <StaffSidebar tabs={tabs} activeTab={activeTab} onSelect={handleTabChange} badges={badges} open={menuOpen} onClose={closeMenu} menuButton={menuButton} />
      <StaffTopbar
        title={activeLabel}
        role={role}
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
          {activeTab !== "dashboard" && activeTab !== "worship" && activeTab !== "servants" && activeTab !== "courses" && activeTab !== "audit" && activeTab !== "media" && activeTab !== "banners" && activeTab !== "staff" && activeTab !== "interest" && activeTab !== "prayer" && activeTab !== "visit" && activeTab !== "whatsapp" && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setIsMutationOpen(true);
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
              role={role}
              announcements={announcements}
              events={events}
              schedules={schedules}
              departments={departments}
              courses={initialCourses}
              prayer={initialPrayerRequests}
              visits={initialVisits}
              interest={initialStudyInterest}
              stats={dashboardStats}
              worship={initialWorshipServices}
              onOpenTab={handleTabChange}
            />
          ) : activeTab === "worship" ? (
            <WorshipServiceManager initialServices={initialWorshipServices} role={role} error={worshipServicesError} onNotification={showNotification} />
          ) : activeTab === "servants" ? (
            <ServantManager people={initialChurchPeople} assignments={initialChurchAssignments} photos={initialMediaAssets} role={role} error={churchError} onNotification={showNotification} />
          ) : activeTab === "courses" ? (
            <CourseManager courses={initialCourses} lessons={initialCourseLessons} role={role} onNotification={showNotification} error={coursesError} imports={initialCourseImports} importsError={courseImportsError} />
          ) : activeTab === "interest" ? (
            role === "admin" ? <StudyInterestManager leads={initialStudyInterest} error={studyInterestError} /> : null
          ) : activeTab === "prayer" ? (
            role === "admin" ? <PrayerRequestManager rows={initialPrayerRequests} error={prayerRequestsError} /> : null
          ) : activeTab === "visit" ? (
            role === "admin" ? <VisitManager rows={initialVisits} error={visitsError} /> : null
          ) : activeTab === "whatsapp" ? (
            role === "admin" ? <WhatsAppManager initialSettings={initialWhatsAppSettings} initialRecipients={initialWhatsAppRecipients} initialFailures={initialWhatsAppFailures} error={whatsAppError} onNotification={showNotification} /> : null
          ) : activeTab === "audit" ? (
            role === "admin" ? <>
              <PastoralRetentionPanel counts={expiredPastoralCounts} error={expiredPastoralError} accessLogs={initialPastoralAccessLogs} />
              <AuditLogViewer logs={initialAuditLogs} error={auditLogsError} />
            </> : null
          ) : activeTab === "staff" ? (
            role === "admin" ? (
              <StaffManager
                initialStaff={initialStaff}
                currentUserId={currentUserId}
                onNotification={showNotification}
              />
            ) : null
          ) : activeTab === "media" ? (
            <MediaManager
              initialAssets={initialMediaAssets}
              initialAlbums={initialMediaAlbums}
              role={role}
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
                onNotification={showNotification}
                role={role}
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

      {/* Dialogs */}
      {activeTab !== "dashboard" && activeTab !== "worship" && activeTab !== "servants" && activeTab !== "courses" && activeTab !== "audit" && activeTab !== "media" && activeTab !== "banners" && activeTab !== "staff" && activeTab !== "interest" && activeTab !== "prayer" && activeTab !== "visit" && activeTab !== "whatsapp" && (
        <ContentMutationDialog
          key={`${activeTab}_${editingItem?.id || "new"}`}
          isOpen={isMutationOpen}
          onClose={() => {
            setIsMutationOpen(false);
            setEditingItem(null);
          }}
          onSave={handleSave}
          entityType={activeTab}
          initialData={editingItem}
          mediaAssets={initialMediaAssets}
          isSaving={isLoading}
        />
      )}

      {activeTab !== "dashboard" && activeTab !== "worship" && activeTab !== "servants" && activeTab !== "courses" && activeTab !== "audit" && activeTab !== "media" && activeTab !== "banners" && activeTab !== "staff" && activeTab !== "interest" && activeTab !== "prayer" && activeTab !== "visit" && activeTab !== "whatsapp" && (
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
