import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { adminFailure, readJsonObject, requireJson } from "@/lib/whatsapp/admin";
import { groupPostPreview, parseContactIds, parseMode, parseSource, sendGroupPost } from "@/lib/whatsapp/group-post";

// The right to manage the content is the right to post it to the group.
const GROUP_POST_PERMISSION = { announcements: "konten.kelola", worship_services: "ibadah.kelola", events: "konten.kelola" } as const;

// Editors cannot read whatsapp_settings or write whatsapp_messages, so the service client is used after staff auth passes.
export async function GET(request: Request): Promise<Response> {
  try {
    const client = await createServerSupabaseClient();
    const params = new URL(request.url).searchParams;
    const table = parseSource(params.get("source_table"), params.get("source_id"));
    await requirePermission(client, GROUP_POST_PERMISSION[table]);
    return Response.json(await groupPostPreview(createSupabaseAdminClient(), table, params.get("source_id") as string));
  } catch (error) {
    return adminFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    const input = await readJsonObject(request);
    const table = parseSource(input.source_table, input.source_id);
    const { user } = await requirePermission(client, GROUP_POST_PERMISSION[table]);
    const contactIds = parseContactIds(input.contact_ids);
    const mode = parseMode(input.mode);
    const { petugas } = await sendGroupPost(createSupabaseAdminClient(), wahaFromEnv(), table, input.source_id as string, user.id, contactIds, mode);
    return Response.json({ success: true, petugas });
  } catch (error) {
    return adminFailure(error);
  }
}
