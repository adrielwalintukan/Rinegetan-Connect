import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireActiveStaff } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, readJsonObject, requireJson } from "@/lib/whatsapp/admin";
import { groupPostPreview, parseSource, sendGroupPost } from "@/lib/whatsapp/group-post";

// Editors cannot read whatsapp_settings or write whatsapp_messages, so the service client is used after staff auth passes.
export async function GET(request: Request): Promise<Response> {
  try {
    await requireActiveStaff(await createServerSupabaseClient());
    const params = new URL(request.url).searchParams;
    const table = parseSource(params.get("source_table"), params.get("source_id"));
    return Response.json(await groupPostPreview(createSupabaseAdminClient(), table, params.get("source_id") as string));
  } catch (error) {
    return adminFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const { user } = await requireActiveStaff(await createServerSupabaseClient());
    const input = await readJsonObject(request);
    const table = parseSource(input.source_table, input.source_id);
    await sendGroupPost(createSupabaseAdminClient(), wahaFromEnv(), table, input.source_id as string, user.id);
    return Response.json({ success: true });
  } catch (error) {
    return adminFailure(error);
  }
}
