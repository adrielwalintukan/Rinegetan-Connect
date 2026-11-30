// frontend/src/app/api/statistik/tayang/route.ts
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { handlePageView } from "@/lib/analytics/page-view";

export const runtime = "nodejs";

export function POST(request: Request): Promise<Response> {
  return handlePageView(request, { createAdmin: createSupabaseAdminClient });
}
