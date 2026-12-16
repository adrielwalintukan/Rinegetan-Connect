import { PublicInputError } from "../api/errors.mjs";
import { normalizePhone } from "./messages.mjs";

const MAX_CONTACTS = 40;

/** Validates the staff form payload; rows without a phone are dropped. @param {unknown} input */
export function parseContacts(input) {
  if (!Array.isArray(input) || input.length > MAX_CONTACTS) throw new PublicInputError("Daftar petugas tidak valid.");
  const rows = [];
  input.forEach((item, position) => {
    const raw = String(item?.phone ?? "").trim();
    if (!raw) return;
    const role = String(item?.role ?? "").trim();
    const name = String(item?.name ?? "").trim();
    if (role.length < 1 || role.length > 80 || name.length < 1 || name.length > 120) throw new PublicInputError("Peran dan nama petugas wajib diisi.");
    rows.push({ role, name, phone: normalizePhone(raw), position });
  });
  return rows;
}

/** One entry per phone number (roles merged, name from the first contact). @param {{ id: string, name: string, role: string, phone: string }[]} contacts */
export function groupByPhone(contacts) {
  const byPhone = new Map();
  for (const c of contacts) {
    const entry = byPhone.get(c.phone) ?? { phone: c.phone, name: c.name, roles: [], contactIds: [] };
    entry.roles.push(c.role);
    entry.contactIds.push(c.id);
    byPhone.set(c.phone, entry);
  }
  return [...byPhone.values()];
}
