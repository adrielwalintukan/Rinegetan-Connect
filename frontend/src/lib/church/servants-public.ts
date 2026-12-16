import * as impl from "./servants-public.mjs";
import type { ServantCategory } from "@/types/church";

export interface PublicServant {
  id: string;
  category: ServantCategory;
  unit: string;
  role: string;
  position: number;
  name: string;
  honorific: string | null;
  photoUrl: string | null;
}
export interface ServantGroup { unit: string; people: PublicServant[] }
export interface PublicServants { termYear: number | null; entries: PublicServant[] }

export const initialsOf: (name: string) => string = impl.initialsOf;
export const displayName: (entry: { name: string; honorific: string | null }) => string = impl.displayName;
export const latestTerm = impl.latestTerm as <T extends { term_year: number }>(rows: T[]) => { termYear: number | null; rows: T[] };
export const groupCategory = impl.groupCategory as (entries: PublicServant[], category: ServantCategory) => ServantGroup[];
export const searchServants = impl.searchServants as (entries: PublicServant[], query: string) => PublicServant[];
