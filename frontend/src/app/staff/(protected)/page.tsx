import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveStaff } from "@/lib/staff/server";
import { StaffDashboard, type TabType } from "@/components/staff/StaffDashboard";
import { getSiteSectionMedia } from "@/lib/public/queries";
import { loadCourseImports } from "@/lib/courses/import-actions";
import { loadStudyInterestLeads } from "@/lib/forms/study-interest-admin";
import { loadExpiredPastoralCounts, loadPastoralRows, recordPastoralAccess } from "@/lib/forms/pastoral-admin";
import type { PastoralCounts, PrayerRequest, StudyInterestLead, VisitSubmission } from "@/types/forms";
import type { Course, CourseImport, CourseLesson } from "@/types/courses";
import type { ContentItem } from "@/components/staff/ContentTable";
import { loadAuditLogs, loadPastoralAccessLogs } from "@/lib/staff/audit";
import { loadCourseCollection } from "@/lib/courses/queries";
import { loadDashboardStats } from "@/lib/staff/dashboard-stats";
import type { WorshipService } from "@/lib/worship/services";
import type { ChurchAssignment, ChurchPerson } from "@/types/church";
import type { MediaAsset, MediaAlbum } from "@/types/media";
import type { StaffMember } from "@/components/staff/StaffManager";
import type { WhatsAppFailure, WhatsAppRecipient, WhatsAppSettings } from "@/components/staff/WhatsAppManager";

// Outside the component: the render lint rejects Date.now() inside it.
const daysAgoIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export const dynamic = "force-dynamic";

export default async function StaffHomePage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const client = await createServerSupabaseClient();
  const staff = await requireActiveStaff(client);
  const rawTab = typeof resolvedParams?.tab === "string" ? resolvedParams.tab : undefined;
  const initialTab = (rawTab === "staff" || rawTab === "audit" || rawTab === "interest" || rawTab === "prayer" || rawTab === "visit" || rawTab === "whatsapp") && staff.role !== "admin" ? "announcements" : rawTab;

  // Fetch initial content securely server-side
  const [
    announcementsRes,
    eventsRes,
    schedulesRes,
    departmentsRes,
    auditLogsRes,
    mediaAssetsRes,
    mediaAlbumsRes,
    sectionMedia,
    coursesRes,
    lessonsRes,
    importsRes,
    interestRes,
    prayerRes,
    visitRes,
    accessLogsRes,
    expiredRes,
    dashboardStats,
    worshipRes,
    churchRes,
    whatsappRes,
  ] = await Promise.all([
    client
      .from("announcements")
      .select("*")
      .order("created_at", { ascending: false }),
    client
      .from("events")
      .select("*")
      .order("created_at", { ascending: false }),
    client
      .from("schedules")
      .select("*")
      .order("position", { ascending: true }),
    client
      .from("departments")
      .select("*")
      .order("name", { ascending: true }),
    loadAuditLogs(client, staff.role),
    client
      .from("media_assets")
      .select("*")
      .order("created_at", { ascending: false }),
    client
      .from("media_albums")
      .select("*")
      .order("occurred_on", { ascending: false }),
    getSiteSectionMedia(),
    loadCourseCollection(client, "courses"),
    loadCourseCollection(client, "course_lessons"),
    loadCourseImports(client),
    // Private form queries are independent; Editors never start them.
    (async () => staff.role === "admin" ? await loadStudyInterestLeads(client) : { data: [], error: false })(),
    (async () => staff.role === "admin" ? await loadPastoralRows(client, "prayer_requests") : { data: [], error: false })(),
    (async () => staff.role === "admin" ? await loadPastoralRows(client, "visitor_submissions") : { data: [], error: false })(),
    loadPastoralAccessLogs(client, staff.role),
    (async () => staff.role === "admin" ? await loadExpiredPastoralCounts(client) : { data: null, error: false })(),
    loadDashboardStats(client),
    // shortcut: newest 300 rosters only (about 6 years of weekly entries); add paging if the list ever needs older ones.
    (async () => {
      // Fails on its own: a missing table or a dropped connection must not take the whole portal down.
      try {
        const { data, error } = await client.from("worship_services").select("*").order("service_date", { ascending: false }).limit(300);
        return { data, error: Boolean(error) };
      } catch {
        return { data: null, error: true };
      }
    })(),
    // Fails on its own, like the roster above. shortcut: the newest 2000 assignments; page by term year if a church ever outgrows it.
    (async () => {
      try {
        const [people, assignments] = await Promise.all([
          client.from("church_people").select("id,full_name,honorific,photo_asset_id").order("full_name").limit(2000),
          client.from("church_assignments").select("id,term_year,person_id,category,unit,role,position,status").order("term_year", { ascending: false }).limit(2000),
        ]);
        return { people: people.data, assignments: assignments.data, error: Boolean(people.error || assignments.error) };
      } catch {
        return { people: null, assignments: null, error: true };
      }
    })(),
    // Admin only, and fails on its own like the rosters above. Failures: the last 7 days of staff notifications.
    (async () => {
      if (staff.role !== "admin") return { settings: null, recipients: [], failures: [], error: false };
      try {
        const since = daysAgoIso(7);
        const [settings, recipients, failures] = await Promise.all([
          client.from("whatsapp_settings").select("group_chat_id,group_name").eq("id", 1).maybeSingle(),
          client.from("whatsapp_recipients").select("id,name,phone,active,notify_prayer,notify_visit,notify_study_interest").order("name"),
          client.from("whatsapp_messages").select("id,source_table,recipient_id,error,created_at").eq("kind", "staff_notification").eq("status", "failed").gte("created_at", since).order("created_at", { ascending: false }).limit(100),
        ]);
        return { settings: settings.data, recipients: recipients.data ?? [], failures: failures.data ?? [], error: Boolean(settings.error || recipients.error || failures.error) };
      } catch {
        return { settings: null, recipients: [], failures: [], error: true };
      }
    })(),
  ]);

  // Fail closed: pastoral rows reach the browser only after their access audit is written.
  const accessRecorded = staff.role === "admin" && await recordPastoralAccess(client, {
    study_interest_leads: interestRes.data?.length ?? 0,
    prayer_requests: prayerRes.data?.length ?? 0,
    visitor_submissions: visitRes.data?.length ?? 0,
  });
  const pastoral = <T,>(res: { data: unknown[] | null; error: boolean }) =>
    accessRecorded && !res.error ? (res.data as T[] | null) || [] : [];
  const pastoralError = (res: { error: boolean }, message: string) =>
    staff.role === "admin" && (res.error || !accessRecorded) ? message : null;

  const staffRes =
    staff.role === "admin"
      ? await client
          .from("profiles")
          .select("id, display_name, is_active, created_at, staff_roles(role)")
          .order("created_at", { ascending: true })
      : { data: [] };
  const initialStaff: StaffMember[] = (staffRes.data || []).map((row) => {
    const roles = row.staff_roles as { role: StaffMember["role"] } | { role: StaffMember["role"] }[] | null;
    return {
      id: row.id,
      display_name: row.display_name,
      is_active: row.is_active,
      created_at: row.created_at,
      role: (Array.isArray(roles) ? roles[0]?.role : roles?.role) ?? null,
    };
  });

  return (
    <StaffDashboard
      userEmail={staff.user.email || "staff@gmahkrinegetan.org"}
      role={staff.role}
      initialAnnouncements={(announcementsRes.data as ContentItem[]) || []}
      initialEvents={(eventsRes.data as ContentItem[]) || []}
      initialSchedules={(schedulesRes.data as ContentItem[]) || []}
      initialDepartments={(departmentsRes.data as ContentItem[]) || []}
      initialAuditLogs={auditLogsRes.data}
      auditLogsError={auditLogsRes.error}
      initialMediaAssets={(mediaAssetsRes.data as MediaAsset[]) || []}
      initialMediaAlbums={(mediaAlbumsRes.data as MediaAlbum[]) || []}
      initialSectionMedia={sectionMedia}
      currentUserId={staff.user.id}
      initialStaff={initialStaff}
      initialTab={initialTab as TabType | undefined}
      initialCourses={(coursesRes.data as Course[]) || []}
      initialCourseLessons={(lessonsRes.data as CourseLesson[]) || []}
      initialCourseImports={(importsRes.data as CourseImport[]) || []}
      courseImportsError={importsRes.error ? "Daftar impor gagal dimuat. Silakan coba muat ulang." : null}
      initialStudyInterest={pastoral<StudyInterestLead>(interestRes)}
      studyInterestError={pastoralError(interestRes, "Data minat belajar gagal dimuat. Silakan coba muat ulang.")}
      initialPrayerRequests={pastoral<PrayerRequest>(prayerRes)}
      prayerRequestsError={pastoralError(prayerRes, "Data permohonan doa gagal dimuat. Silakan coba muat ulang.")}
      initialVisits={pastoral<VisitSubmission>(visitRes)}
      visitsError={pastoralError(visitRes, "Data kunjungan gagal dimuat. Silakan coba muat ulang.")}
      initialPastoralAccessLogs={accessLogsRes.data}
      expiredPastoralCounts={expiredRes.data as PastoralCounts | null}
      expiredPastoralError={expiredRes.error ? "Jumlah data kedaluwarsa gagal dimuat. Silakan coba muat ulang." : null}
      dashboardStats={dashboardStats}
      initialWorshipServices={(worshipRes.data as WorshipService[]) || []}
      worshipServicesError={worshipRes.error ? "Jadwal pelayanan gagal dimuat. Silakan coba muat ulang." : null}
      initialChurchPeople={(churchRes.people as ChurchPerson[]) || []}
      initialChurchAssignments={(churchRes.assignments as ChurchAssignment[]) || []}
      churchError={churchRes.error ? "Daftar pelayan jemaat gagal dimuat. Silakan coba muat ulang." : null}
      initialWhatsAppSettings={whatsappRes.settings as WhatsAppSettings | null}
      initialWhatsAppRecipients={whatsappRes.recipients as WhatsAppRecipient[]}
      initialWhatsAppFailures={whatsappRes.failures as WhatsAppFailure[]}
      whatsAppError={whatsappRes.error ? "Data WhatsApp gagal dimuat. Silakan coba muat ulang." : null}
      coursesError={coursesRes.error || lessonsRes.error ? "Materi gagal dimuat. Silakan coba muat ulang." : null}
    />
  );
}

