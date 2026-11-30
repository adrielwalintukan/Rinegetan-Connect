// frontend/src/lib/worship/services.ts
export {
  SERVICE_TYPES, serviceType, templateRoles, formatServiceDate, formatTime, formatTimeRange, filledRoles, leadRoles,
  normalizeWorshipForm, duplicateForNextWeek, lastStartTime, upcomingServices, possibleDuplicates, whatsappText,
} from "./services.mjs";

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
  updated_at?: string;
}
