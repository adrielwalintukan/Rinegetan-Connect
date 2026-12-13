import type { SupabaseClient } from "@supabase/supabase-js";
import * as impl from "./servant-import-action.mjs";
import type { ServantIssue, ServantRow } from "./servant-import";

export interface ImportInput { termYear: number; text: string; dryRun: boolean }
export type ImportPreview = {
  dryRun: true; termYear: number; termYearHint: number | null;
  rows: (ServantRow & { existing: boolean })[]; issues: ServantIssue[]; similar: [string, string][];
  summary: { category: string; unit: string; count: number }[]; people: { total: number; existing: number };
};
export type ImportResult = { dryRun: false; termYear: number; people_created: number; assignments_created: number; assignments_skipped: number; skippedLines: number };

export const parseImportInput = impl.parseImportInput as (input: unknown) => ImportInput;
export const runRosterImport = impl.runRosterImport as (client: SupabaseClient, permissions: string[], input: ImportInput) => Promise<ImportPreview | ImportResult>;

export const parseBulkStatusInput = impl.parseBulkStatusInput as (input: unknown) => { termYear: number; from: string; to: string };
export const runBulkStatus = impl.runBulkStatus as (client: SupabaseClient, permissions: string[], input: { termYear: number; from: string; to: string }) => Promise<{ changed: number }>;
