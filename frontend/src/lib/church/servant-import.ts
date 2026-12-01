import * as impl from "./servant-import.mjs";

export type ServantCategory = "pendeta" | "pimpinan" | "majelis" | "departemen" | "diakon" | "diakones";
export interface ServantRow { category: ServantCategory; unit: string; role: string; position: number; full_name: string; honorific: string | null }
export interface ServantIssue { line: number; text: string; reason: string }
export interface ParsedRoster { rows: ServantRow[]; issues: ServantIssue[]; termYearHint: number | null; similar: [string, string][] }

export const MAX_IMPORT_ROWS: number = impl.MAX_IMPORT_ROWS;
export const MAX_IMPORT_CHARS: number = impl.MAX_IMPORT_CHARS;
export const parseServantRoster = impl.parseServantRoster as (text: string) => ParsedRoster;
export const summarizeRoster = impl.summarizeRoster as (rows: { category: string; unit: string }[]) => { category: string; unit: string; count: number }[];
