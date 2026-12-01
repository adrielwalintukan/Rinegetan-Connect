import * as impl from "./portal-header.mjs";
import type { TabType } from "@/components/staff/StaffDashboard";

export interface SearchEntry { key: string; group: string; label: string; hint: string; tab: TabType }
export interface StaffNotification { key: string; tab: TabType; title: string; detail: string; at: string }

export const buildSearchIndex = impl.buildSearchIndex as (input: { tabs: { id: TabType; label: string }[]; sources: Record<string, unknown[] | undefined> }) => SearchEntry[];
export const searchIndex = impl.searchIndex as (index: SearchEntry[], query: string, limit?: number) => SearchEntry[];
export const buildStaffNotifications = impl.buildStaffNotifications as (input: {
  role: "admin" | "editor"; prayer?: unknown[]; visits?: unknown[]; interest?: unknown[]; imports?: unknown[]; worship?: unknown[]; today: string;
}) => StaffNotification[];
export const unreadCount: (items: { at: string }[], lastSeen: string | null) => number = impl.unreadCount;
export const relativeTime: (at: string, now?: Date) => string = impl.relativeTime;
export const initialsFromEmail: (email: string) => string = impl.initialsFromEmail;
