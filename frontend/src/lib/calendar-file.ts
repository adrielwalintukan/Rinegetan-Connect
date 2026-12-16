import * as impl from "./calendar-file.mjs";

export const eventIcs = impl.eventIcs as (
  event: { slug: string; title: string; starts_at: string; ends_at?: string | null; location?: string | null; summary?: string | null },
  url: string,
) => string;
