alter table public.events add column announce boolean not null default false;
comment on column public.events.announce is 'Show published event in announcements until it ends.';

alter table public.announcements add column visible_until date;
comment on column public.announcements.visible_until is 'Inclusive WITA date. Defaults to 30 days after publication when null.';
