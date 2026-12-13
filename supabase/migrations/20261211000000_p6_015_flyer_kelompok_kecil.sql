-- supabase/migrations/20261211000000_p6_015_flyer_kelompok_kecil.sql
-- 1. A Kelompok Kecil roster names its group (free text; staff add new groups by typing them).
-- 2. A worship service can carry a flyer, like events and announcements already can (cover_asset_id).
-- 3. Flyers uploaded from a form stay out of the public gallery; staff can toggle any asset in Kelola Media.

alter table public.worship_services
  add column small_group text,
  add column flyer_asset_id uuid references public.media_assets (id) on delete set null;
comment on column public.worship_services.small_group is 'Kelompok Kecil name, e.g. Israel. Only meaningful for service_type kelompok_kecil.';
comment on column public.worship_services.flyer_asset_id is 'Optional flyer shown on public agenda cards.';
create index worship_services_flyer_asset_id_idx on public.worship_services (flyer_asset_id);

alter table public.media_assets
  add column show_in_gallery boolean not null default true;
comment on column public.media_assets.show_in_gallery is 'False keeps the asset out of the public gallery and home photos (e.g. flyers uploaded from a form).';
