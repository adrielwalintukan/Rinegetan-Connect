import type { ContentStatus } from "./content";

export type ServantCategory = "pendeta" | "pimpinan" | "majelis" | "departemen" | "diakon" | "diakones";

export interface ChurchPerson {
  id: string;
  full_name: string;
  honorific: string | null;
  photo_asset_id: string | null;
}

export interface ChurchAssignment {
  id: string;
  term_year: number;
  person_id: string;
  category: ServantCategory;
  unit: string;
  role: string;
  position: number;
  status: ContentStatus;
}

export const SERVANT_CATEGORIES: { value: ServantCategory; label: string }[] = [
  { value: "pendeta", label: "Pendeta" },
  { value: "pimpinan", label: "Pimpinan Jemaat" },
  { value: "majelis", label: "Majelis Jemaat" },
  { value: "departemen", label: "Departemen" },
  { value: "diakon", label: "Diakon" },
  { value: "diakones", label: "Diakones" },
];
