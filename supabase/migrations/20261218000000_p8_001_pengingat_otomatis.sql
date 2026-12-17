-- p8_001: opt-in flag for the daily automatic WhatsApp reminder (day before, morning).
alter table public.events
  add column auto_reminder boolean not null default false;
comment on column public.events.auto_reminder is 'When true, the daily cron sends the WhatsApp reminder the day before the event (once per event date).';

alter table public.worship_services
  add column auto_reminder boolean not null default false;
comment on column public.worship_services.auto_reminder is 'When true, the daily cron sends the WhatsApp reminder the day before the service (once per service date).';
