// Browser helpers for the petugas contact route (the numbers shown in staff forms).
export interface PetugasContact { role: string; name: string; phone: string }
export type PetugasSource = "worship_services" | "events";

export const PETUGAS_NOTE = "Pastikan petugas setuju dihubungi lewat WhatsApp. Nomor dihapus otomatis 7 hari setelah acara.";

/** 6281234567890@c.us becomes 081234567890 for the form field. */
export const toNational = (phone: string) => `0${phone.replace(/@c\.us$/, "").replace(/^62/, "")}`;
export const contactKey = (role: string, name: string) => `${role.trim()}\u0000${name.trim()}`;

export async function loadContacts(table: PetugasSource, id: string): Promise<PetugasContact[]> {
  const res = await fetch(`/api/staff/whatsapp/petugas?source_table=${table}&source_id=${encodeURIComponent(id)}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Gagal memuat nomor petugas");
  return (json.data as PetugasContact[]).map((c) => ({ role: c.role, name: c.name, phone: toNational(c.phone) }));
}

export async function saveContacts(table: PetugasSource, id: string, contacts: PetugasContact[]): Promise<void> {
  const res = await fetch("/api/staff/whatsapp/petugas", {
    method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source_table: table, source_id: id, contacts }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Gagal menyimpan nomor petugas");
}
