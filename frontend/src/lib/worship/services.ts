// frontend/src/lib/worship/services.ts
export {
  SERVICE_TYPES, serviceType, templateRoles, formatServiceDate, formatTime, formatTimeRange,
  normalizeWorshipForm, lastStartTime, possibleDuplicates, whatsappText, weekdayWarning, homeAgenda, homeAnnouncements,
} from "./services.mjs";
import * as impl from "./services.mjs";

export interface WorshipRole {
  section?: string;
  role: string;
  names: string[];
}

export interface WorshipService {
  id: string;
  service_type: string;
  service_date: string;
  start_time: string;
  end_time: string | null;
  location: string;
  host_family: string | null;
  notes: string | null;
  roles: WorshipRole[];
  status: "draft" | "published" | "archived";
  announce?: boolean;
  updated_at?: string;
}

export const filledRoles = impl.filledRoles as (service: Pick<WorshipService, "roles">) => WorshipRole[];
export const leadRoles = impl.leadRoles as (service: Pick<WorshipService, "roles">) => WorshipRole[];
export const upcomingServices = impl.upcomingServices as (services: WorshipService[], today: string, days?: number) => WorshipService[];
export const duplicateForNextWeek = impl.duplicateForNextWeek as (service: WorshipService) => Omit<WorshipService, "id" | "updated_at">;
