import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveStaff } from "@/lib/staff/server";
import { can, TAB_PERMISSION } from "@/lib/staff/permissions";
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
import type { StaffMember, StaffRoleOption } from "@/components/staff/StaffManager";
import { loadAccessData } from "@/lib/staff/access";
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
  const may = (code: string) => can(staff.permissions, code);
  // A tab the account may not open falls back to the dashboard, which every account has.
  const initialTab = rawTab === undefined || may(TAB_PERMISSION[rawTab as TabType] ?? "") ? rawTab : "dashboard";

  // Fetch initial content securely server-side
  const [
    announcementsRes,
    eventsRes,
    schedulesRes,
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
    loadAuditLogs(client, staff.permissions),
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
    // Private form queries are independent; each starts only with its own right.
    (async () => may("pastoral.minat") ? await loadStudyInterestLeads(client) : { data: [], error: false })(),
    (async () => may("pastoral.doa") ? await loadPastoralRows(client, "prayer_requests") : { data: [], error: false })(),
    (async () => may("pastoral.kunjungan") ? await loadPastoralRows(client, "visitor_submissions") : { data: [], error: false })(),
    loadPastoralAccessLogs(client, staff.permissions),
    (async () => may("pastoral.bersihkan") ? await loadExpiredPastoralCounts(client) : { data: null, error: false })(),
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
      if (!may("hak_akses.kelola")) return { settings: null, recipients: [], failures: [], error: false };
      try {
        const since = daysAgoIso(7);
        const [settings, recipients, failures] = await Promise.all([
          client.from("whatsapp_settings").select("group_chat_id,group_name").eq("id", 1).maybeSingle(),
          client.from("whatsapp_recipients").select("id,name,phone,active,notify_prayer,notify_visit,notify_study_interest").order("name"),
          client.from("whatsapp_messages").select("id,kind,source_table,source_id,recipient_id,contact_id,chat_id,error,created_at").in("kind", ["staff_notification", "petugas"]).eq("status", "failed").gte("created_at", since).order("created_at", { ascending: false }).limit(100),
        ]);
        // A failure that "Kirim ulang" already delivered keeps its failed row; hide it once a later sent row exists for the pair.
        const failed = failures.data ?? [];
        const key = (r: { kind: string; source_id: string | null; recipient_id?: string | null; chat_id?: string | null }) =>
          r.kind === "petugas" ? `p:${r.source_id}:${r.chat_id}` : `${r.source_id}:${r.recipient_id}`;
        const resent = failed.length ? await client.from("whatsapp_messages").select("kind,source_id,recipient_id,chat_id,created_at").in("kind", ["staff_notification", "petugas"]).eq("status", "sent")
          .in("source_id", [...new Set(failed.map((f) => f.source_id))]) : { data: [], error: null };
        const lastSent = new Map<string, string>();
        for (const r of resent.data ?? []) if ((lastSent.get(key(r)) ?? "") < r.created_at) lastSent.set(key(r), r.created_at);
        const open = failed.filter((f) => (lastSent.get(key(f)) ?? "") <= f.created_at);
        // Petugas rows are labelled "<nama> (<peran>)" from the current contacts of the same source and phone.
        const petugasIds = [...new Set(open.filter((f) => f.kind === "petugas").map((f) => f.source_id))];
        const contacts = petugasIds.length ? await client.from("kontak_petugas").select("id,name,role,phone,worship_service_id,event_id").or(`worship_service_id.in.(${petugasIds.join(",")}),event_id.in.(${petugasIds.join(",")})`) : { data: [], error: null };
        const rows = contacts.data ?? [];
        const labelled = open.map((f) => {
          const own = f.kind === "petugas" ? rows.find((c) => c.id === f.contact_id) : null;
          const same = own ? rows.filter((c) => c.phone === own.phone && (c.worship_service_id ?? c.event_id) === f.source_id) : [];
          return { ...f, chat_id: null, label: own ? `${own.name} (${same.map((c) => c.role).join(", ")})` : null };
        });
        return { settings: settings.data, recipients: recipients.data ?? [], failures: labelled,
          error: Boolean(settings.error || recipients.error || failures.error || resent.error || contacts.error) };
      } catch {
        return { settings: null, recipients: [], failures: [], error: true };
      }
    })(),
  ]);

  // Fail closed: pastoral rows reach the browser only after their access audit is written.
  const accessRecorded = (may("pastoral.minat") || may("pastoral.doa") || may("pastoral.kunjungan")) && await recordPastoralAccess(client, {
    study_interest_leads: interestRes.data?.length ?? 0,
    prayer_requests: prayerRes.data?.length ?? 0,
    visitor_submissions: visitRes.data?.length ?? 0,
  });
  const pastoral = <T,>(res: { data: unknown[] | null; error: boolean }) =>
    accessRecorded && !res.error ? (res.data as T[] | null) || [] : [];
  const pastoralError = (res: { error: boolean }, code: string, message: string) =>
    may(code) && (res.error || !accessRecorded) ? message : null;

  const staffRes =
    may("staf.kelola")
      ? await client
          .from("profiles")
          .select("id, display_name, is_active, created_at, staff_roles(role, roles(name))")
          .order("created_at", { ascending: true })
      : { data: [] };
  const access = may("hak_akses.kelola") ? await loadAccessData(client) : null;
  const rolesRes =
    may("staf.kelola") && !access ? await client.from("roles").select("code, name").order("position") : { data: null };
  const staffRoles: StaffRoleOption[] = (access?.roles ?? (rolesRes.data as StaffRoleOption[] | null) ?? []).map(({ code, name }) => ({ code, name }));

  const initialStaff: StaffMember[] = (staffRes.data || []).map((row) => {
    type RoleRow = { role: string; roles: { name: string } | { name: string }[] | null };
    const roles = row.staff_roles as RoleRow | RoleRow[] | null;
    const assigned = Array.isArray(roles) ? roles[0] : roles;
    const named = Array.isArray(assigned?.roles) ? assigned?.roles[0] : assigned?.roles;
    return {
      id: row.id,
      display_name: row.display_name,
      is_active: row.is_active,
      created_at: row.created_at,
      role: assigned?.role ?? null,
      role_name: named?.name ?? null,
    };
  });

  return (
    <StaffDashboard
      userEmail={staff.user.email || "staff@gmahkrinegetan.org"}
      permissions={staff.permissions}
      roleName={staff.roleName}
      initialAnnouncements={(announcementsRes.data as ContentItem[]) || []}
      initialEvents={(eventsRes.data as ContentItem[]) || []}
      initialSchedules={(schedulesRes.data as ContentItem[]) || []}
      initialAuditLogs={auditLogsRes.data}
      auditLogsError={auditLogsRes.error}
      initialMediaAssets={(mediaAssetsRes.data as MediaAsset[]) || []}
      initialMediaAlbums={(mediaAlbumsRes.data as MediaAlbum[]) || []}
      initialSectionMedia={sectionMedia}
      currentUserId={staff.user.id}
      initialStaff={initialStaff}
      staffRoles={staffRoles}
      isSuperadmin={may("hak_akses.kelola") /* only Superadmin can hold it */}
      initialAccess={access}
      initialTab={initialTab as TabType | undefined}
      initialCourses={(coursesRes.data as Course[]) || []}
      initialCourseLessons={(lessonsRes.data as CourseLesson[]) || []}
      initialCourseImports={(importsRes.data as CourseImport[]) || []}
      courseImportsError={importsRes.error ? "Daftar impor gagal dimuat. Silakan coba muat ulang." : null}
      initialStudyInterest={pastoral<StudyInterestLead>(interestRes)}
      studyInterestError={pastoralError(interestRes, "pastoral.minat", "Data minat belajar gagal dimuat. Silakan coba muat ulang.")}
      initialPrayerRequests={pastoral<PrayerRequest>(prayerRes)}
      prayerRequestsError={pastoralError(prayerRes, "pastoral.doa", "Data permohonan doa gagal dimuat. Silakan coba muat ulang.")}
      initialVisits={pastoral<VisitSubmission>(visitRes)}
      visitsError={pastoralError(visitRes, "pastoral.kunjungan", "Data kunjungan gagal dimuat. Silakan coba muat ulang.")}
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

