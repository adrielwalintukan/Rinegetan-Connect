import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { wahaFromEnv } from "@/lib/whatsapp/client";
import { AdminError, adminFailure, readJsonObject, requireId, requireJson, requireWaha, sendPastoral } from "@/lib/whatsapp/admin";

import { pastoralPermissions as permissions } from "@/lib/forms/pastoral-admin";

export async function POST(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    const admin = await requirePermission(client, "hak_akses.kelola");
    const input = await readJsonObject(request);
    const table = requireId(input, "table") as keyof typeof permissions;
    if (!Object.hasOwn(permissions, table)) throw new AdminError("Jenis formulir tidak valid.", 400);
    if (!admin.permissions.includes(permissions[table])) throw new AdminError("Akses ditolak.", 403);
    const id = requireId(input, "id");
    return Response.json(await sendPastoral(client, requireWaha(wahaFromEnv()), table, id, admin.user.id));
  } catch (error) {
    return adminFailure(error);
  }
}
