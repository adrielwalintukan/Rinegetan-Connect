import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/staff/server";
import { AdminError, adminFailure, readJsonObject, requireJson } from "@/lib/whatsapp/admin";
import { parseContacts } from "@/lib/whatsapp/petugas";

const SOURCES = {
  worship_services: { permission: "ibadah.kelola", column: "worship_service_id" },
  events: { permission: "konten.kelola", column: "event_id" },
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseSource(table: unknown, id: unknown) {
  if (typeof table !== "string" || !Object.hasOwn(SOURCES, table) || typeof id !== "string" || !UUID.test(id)) throw new AdminError("Format permintaan tidak valid.", 400);
  return table as keyof typeof SOURCES;
}

type Row = { id: string; role: string; name: string; phone: string };
// Full phone goes only to staff who may manage the module (prefill); the masked form is for display.
const present = (rows: Row[]) => rows.map(({ id, role, name, phone }) => ({ id, role, name, phone, phone_masked: `***${phone.replace("@c.us", "").slice(-4)}` }));

// The user client is used on purpose: RLS decides who may read or write kontak_petugas.
export async function GET(request: Request): Promise<Response> {
  try {
    const client = await createServerSupabaseClient();
    const params = new URL(request.url).searchParams;
    const table = parseSource(params.get("source_table"), params.get("source_id"));
    await requirePermission(client, SOURCES[table].permission);
    const { data, error } = await client.from("kontak_petugas").select("id, role, name, phone, position")
      .eq(SOURCES[table].column, params.get("source_id") as string).order("position");
    if (error) throw error;
    return Response.json({ data: present(data ?? []) });
  } catch (error) {
    return adminFailure(error);
  }
}

export async function PUT(request: Request): Promise<Response> {
  try {
    const wrongType = requireJson(request);
    if (wrongType) return wrongType;
    const client = await createServerSupabaseClient();
    const input = await readJsonObject(request);
    const table = parseSource(input.source_table, input.source_id);
    await requirePermission(client, SOURCES[table].permission);
    const contacts = parseContacts(input.contacts);
    if (new Set(contacts.map((c) => `${c.role}\u0000${c.name}`)).size !== contacts.length) throw new AdminError("Peran dan nama petugas tidak boleh ganda.", 400);
    const { data, error } = await client.rpc("save_kontak_petugas", { p_source_table: table, p_source_id: input.source_id as string, p_contacts: contacts });
    if (error) {
      if (error.code === "23505") throw new AdminError("Data petugas sedang diubah, coba lagi.", 409);
      throw error;
    }
    return Response.json({ data: present(data ?? []) });
  } catch (error) {
    return adminFailure(error);
  }
}
