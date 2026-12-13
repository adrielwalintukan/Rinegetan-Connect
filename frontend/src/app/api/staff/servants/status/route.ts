import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireActiveStaff, StaffAccessError } from "@/lib/staff/server";
import { parseBulkStatusInput, runBulkStatus } from "@/lib/church/servant-import-action";
import { publicErrorMessage } from "@/lib/api/errors";
import { triggerPublicRevalidation } from "@/lib/public/queries";

// POST { termYear, from, to }: moves every assignment of that term year from one status to another (for example publish all drafts).
export async function POST(request: Request): Promise<Response> {
  try {
    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return Response.json({ error: "Format permintaan tidak valid." }, { status: 400 });
    }
    const parsed = parseBulkStatusInput(input);
    const client = await createServerSupabaseClient();
    const staff = await requireActiveStaff(client);
    const data = await runBulkStatus(client, staff.permissions, parsed);
    triggerPublicRevalidation("church_assignments");
    return Response.json({ success: true, data });
  } catch (error) {
    if (error instanceof StaffAccessError) {
      return Response.json(
        { error: error.code === "not_authenticated" ? "Sesi berakhir. Silakan masuk kembali." : "Hanya staff aktif yang dapat mengelola daftar pelayan." },
        { status: error.code === "not_authenticated" ? 401 : 403 },
      );
    }
    console.error("servants/status failed:", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: publicErrorMessage(error) }, { status: 400 });
  }
}
