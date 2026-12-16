import * as impl from "./weekly-schedule.mjs";

export interface WeeklyRow { day: string; name: string; time: string }
export const weeklyRows = impl.weeklyRows as (schedules: unknown[]) => WeeklyRow[];
export const sabbathTime = impl.sabbathTime as (schedules: unknown[] | undefined) => { name: string; time: string };
