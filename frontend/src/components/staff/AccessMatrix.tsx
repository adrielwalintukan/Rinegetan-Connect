"use client";

import React, { useMemo, useState } from "react";
import { Plus, Save, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { clientErrorMessage } from "@/lib/api/errors";
import { withViewRights } from "@/lib/staff/access";

export interface AccessRole {
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
}

export interface AccessPermission {
  code: string;
  module: string;
  label: string;
  sensitive: boolean;
}

export interface AccessData {
  roles: AccessRole[];
  permissions: AccessPermission[];
  matrix: Record<string, string[]>;
}

const SUPERADMIN = "admin";
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((code) => b.includes(code));
const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-semibold text-white transition hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-navy transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

/** Next draft after a server response: saved or untouched roles take server data; only roles edited against `old` keep their draft. */
export function mergeDraft(
  prev: Record<string, string[]>,
  old: Record<string, string[]>,
  fresh: AccessData,
  savedCodes: string[] = [],
): Record<string, string[]> {
  return Object.fromEntries(
    fresh.roles.map((r) => {
      const keep = !savedCodes.includes(r.code) && !sameSet(prev[r.code] ?? [], old[r.code] ?? []);
      return [r.code, keep ? prev[r.code] : fresh.matrix[r.code] ?? []];
    }),
  );
}

/** Saves roles one by one, in order; stops at the first failure so later roles stay unsaved. */
export async function saveDirtyRoles(
  dirty: AccessRole[],
  post: (role: AccessRole) => Promise<AccessData>,
): Promise<{ saved: string[]; failed: AccessRole | null; latest: AccessData | null }> {
  const saved: string[] = [];
  let latest: AccessData | null = null;
  for (const role of dirty) {
    try {
      latest = await post(role);
      saved.push(role.code);
    } catch {
      return { saved, failed: role, latest };
    }
  }
  return { saved, failed: null, latest };
}

const postAccess = async (body: Record<string, unknown>): Promise<AccessData> => {
  const res = await fetch("/api/staff/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.data) throw new Error(json.message || "Perubahan belum tersimpan. Silakan coba lagi.");
  return json.data as AccessData;
};

export const AccessMatrix: React.FC<AccessData> = (initial) => {
  const [data, setData] = useState<AccessData>(initial);
  const [draft, setDraft] = useState<Record<string, string[]>>(initial.matrix);
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(initial.roles.map((r) => [r.code, r.name])));
  const [mobileRole, setMobileRole] = useState(initial.roles.find((r) => r.code !== SUPERADMIN)?.code ?? SUPERADMIN);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  const modules = useMemo(() => {
    const grouped = new Map<string, AccessPermission[]>();
    for (const permission of data.permissions) grouped.set(permission.module, [...(grouped.get(permission.module) ?? []), permission]);
    return [...grouped.entries()];
  }, [data.permissions]);

  const isChecked = (role: string, code: string) => role === SUPERADMIN || (draft[role] ?? []).includes(code);
  const isDirty = (role: string) => role !== SUPERADMIN && !sameSet(draft[role] ?? [], data.matrix[role] ?? []);

  const toggle = (role: string, code: string) =>
    setDraft((prev) => {
      const current = prev[role] ?? [];
      return { ...prev, [role]: current.includes(code) ? current.filter((c) => c !== code) : [...current, code] };
    });

  const send = async (body: Record<string, unknown>, success: string) => {
    setBusy(true);
    try {
      const fresh = await postAccess(body);
      setData(fresh);
      // Keep unsaved ticks only of roles the user actually changed.
      setDraft((prev) => mergeDraft(prev, data.matrix, fresh));
      setNames(Object.fromEntries(fresh.roles.map((r) => [r.code, r.name])));
      if (!fresh.roles.some((r) => r.code === mobileRole)) setMobileRole(fresh.roles.find((r) => r.code !== SUPERADMIN)?.code ?? SUPERADMIN);
      toast.success(success);
      return true;
    } catch (error) {
      toast.error(clientErrorMessage(error, "Perubahan belum tersimpan. Silakan coba lagi."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const dirtyRoles = data.roles.filter((r) => isDirty(r.code));

  const saveAll = async () => {
    setBusy(true);
    try {
      const { saved, failed, latest } = await saveDirtyRoles(dirtyRoles, (role) =>
        postAccess({ action: "save", code: role.code, permissions: withViewRights(draft[role.code] ?? [], data.permissions) }),
      );
      if (latest) {
        setData(latest);
        setDraft((prev) => mergeDraft(prev, data.matrix, latest, saved));
      }
      if (failed) toast.error(`Hak ${failed.name} belum tersimpan. Perubahan lain tetap ada.`);
      else toast.success("Hak akses disimpan.");
    } finally {
      setBusy(false);
    }
  };

  const dirtyMark = (role: AccessRole) =>
    isDirty(role.code) && (
      <>
        <span aria-hidden="true" className="ml-1.5 inline-block h-2 w-2 rounded-full bg-sabbath-500 align-middle" />
        <span className="sr-only">belum disimpan</span>
      </>
    );

  const checkbox = (role: AccessRole, permission: AccessPermission) => (
    <input
      type="checkbox"
      className="h-5 w-5 rounded border-slate-300 text-navy focus:ring-navy disabled:opacity-60"
      aria-label={`${role.name}: ${permission.module} - ${permission.label}`}
      checked={isChecked(role.code, permission.code)}
      disabled={role.code === SUPERADMIN || busy}
      onChange={() => toggle(role.code, permission.code)}
    />
  );

  const permissionLabel = (permission: AccessPermission) => (
    <span className="text-sm text-slate-700">
      {permission.label}
      {permission.sensitive && (
        <span className="ml-2 rounded-full bg-sabbath-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-sabbath-700">Sensitif</span>
      )}
    </span>
  );

  const mobile = data.roles.find((r) => r.code === mobileRole) ?? data.roles[0];

  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2 text-sm text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy" aria-hidden="true" />
        Centang hak tiap peran lalu simpan. Hak lihat modul dan Dasbor ikut tercentang otomatis. Superadmin selalu memiliki semua hak.
      </p>

      {/* Desktop: role x right table. */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold text-navy">Hak akses</th>
              {data.roles.map((role) => (
                <th key={role.code} scope="col" className="px-3 py-3 text-center align-bottom font-semibold text-navy">
                  <span className="block">{role.name}{dirtyMark(role)}</span>
                </th>
              ))}
            </tr>
          </thead>
          {modules.map(([module, list]) => (
            <tbody key={module} className="border-t border-slate-200">
              <tr className="bg-navy-50/50">
                <th scope="colgroup" colSpan={data.roles.length + 1} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-navy">
                  {module}
                </th>
              </tr>
              {list.map((permission) => (
                <tr key={permission.code} className="border-t border-slate-100">
                  <th scope="row" className="px-4 py-2 font-normal">{permissionLabel(permission)}</th>
                  {data.roles.map((role) => (
                    <td key={role.code} className="px-3 py-2 text-center">{checkbox(role, permission)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      {/* Phone: pick a role, then its rights. */}
      {mobile && (
        <div className="space-y-4 md:hidden">
          <label className="block text-xs font-semibold text-slate-700">
            Peran
            <select
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy"
              value={mobile.code}
              onChange={(event) => setMobileRole(event.target.value)}
            >
              {data.roles.map((role) => (
                <option key={role.code} value={role.code}>{role.name}{isDirty(role.code) ? " (belum disimpan)" : ""}</option>
              ))}
            </select>
          </label>
          {modules.map(([module, list]) => (
            <fieldset key={module} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <legend className="px-1 text-xs font-bold uppercase tracking-wider text-navy">{module}</legend>
              <div className="space-y-1">
                {list.map((permission) => (
                  <label key={permission.code} className="flex min-h-11 items-center gap-3">
                    {checkbox(mobile, permission)}
                    {permissionLabel(permission)}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      )}

      {dirtyRoles.length > 0 && (
        <div role="region" aria-label="Perubahan belum disimpan" className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-navy">Ada perubahan pada {dirtyRoles.length} peran</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => setDraft(data.matrix)} className={`${quietButton} flex-1 sm:flex-none`}>Batal</button>
            <button type="button" disabled={busy} onClick={() => void saveAll()} className={`${primaryButton} flex-1 sm:flex-none`}>
              <Save className="h-4 w-4" aria-hidden="true" /> Simpan perubahan
            </button>
          </div>
        </div>
      )}

      {/* Roles: create, rename, delete. */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h3 className="text-sm font-bold text-navy">Peran</h3>
        <ul className="mt-3 divide-y divide-slate-100">
          {data.roles.map((role) => (
            <li key={role.code} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
              {role.code === SUPERADMIN ? (
                <p className="flex-1 text-sm font-semibold text-navy">{role.name} <span className="font-normal text-slate-500">(terkunci)</span></p>
              ) : (
                <input
                  type="text"
                  maxLength={60}
                  aria-label={`Nama peran ${role.name}`}
                  value={names[role.code] ?? ""}
                  onChange={(event) => setNames((prev) => ({ ...prev, [role.code]: event.target.value }))}
                  className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm text-navy focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy"
                />
              )}
              {role.code !== SUPERADMIN && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy || !names[role.code]?.trim() || names[role.code].trim() === role.name}
                    onClick={() => send({ action: "update", code: role.code, name: names[role.code], description: role.description }, "Nama peran diperbarui.")}
                    className={quietButton}
                  >
                    Ganti nama
                  </button>
                  {!role.is_system && (
                    <button
                      type="button"
                      aria-label={`Hapus peran ${role.name}`}
                      title="Hapus peran"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Hapus peran ${role.name}? Hak-haknya ikut terhapus.`)) void send({ action: "delete", code: role.code }, "Peran dihapus.");
                      }}
                      className={`${quietButton} text-red-600 hover:bg-red-50`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={async (event) => {
            event.preventDefault();
            if (await send({ action: "create", name: newName }, "Peran baru dibuat. Centang hak-haknya lalu simpan.")) setNewName("");
          }}
        >
          <input
            type="text"
            required
            maxLength={60}
            aria-label="Nama peran baru"
            placeholder="Nama peran baru, mis. Tim Media"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm text-navy focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy"
          />
          <button type="submit" disabled={busy || !newName.trim()} className={primaryButton}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Buat peran
          </button>
        </form>
      </section>
    </div>
  );
};
