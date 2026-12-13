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
      const res = await fetch("/api/staff/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.data) throw new Error(json.message || "Perubahan belum tersimpan. Silakan coba lagi.");
      const fresh = json.data as AccessData;
      setData(fresh);
      setDraft(fresh.matrix);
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

  const save = (role: AccessRole) =>
    send({ action: "save", code: role.code, permissions: withViewRights(draft[role.code] ?? [], data.permissions) }, `Hak ${role.name} disimpan.`);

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
                  <span className="block">{role.name}</span>
                  {role.code !== SUPERADMIN && (
                    <button type="button" onClick={() => save(role)} disabled={busy || !isDirty(role.code)} className={`${primaryButton} mt-2 min-h-9 px-3 text-xs`}>
                      <Save className="h-3.5 w-3.5" aria-hidden="true" /> Simpan
                    </button>
                  )}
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
                <option key={role.code} value={role.code}>{role.name}</option>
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
          {mobile.code !== SUPERADMIN && (
            <button type="button" onClick={() => save(mobile)} disabled={busy || !isDirty(mobile.code)} className={`${primaryButton} w-full`}>
              <Save className="h-4 w-4" aria-hidden="true" /> Simpan hak {mobile.name}
            </button>
          )}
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
