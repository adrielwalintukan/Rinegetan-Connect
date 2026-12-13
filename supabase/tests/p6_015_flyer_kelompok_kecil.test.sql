-- supabase/tests/p6_015_flyer_kelompok_kecil.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.

select has_column('public', 'worship_services', 'small_group', 'services can name their small group');
select col_type_is('public', 'worship_services', 'small_group', 'text', 'small_group is free text');
select col_is_null('public', 'worship_services', 'small_group', 'small_group is optional');
select has_column('public', 'worship_services', 'flyer_asset_id', 'services can carry a flyer');
select fk_ok('public', 'worship_services', 'flyer_asset_id', 'public', 'media_assets', 'id', 'flyer points at a media asset');
select has_column('public', 'media_assets', 'show_in_gallery', 'assets can opt out of the gallery');
select col_not_null('public', 'media_assets', 'show_in_gallery', 'show_in_gallery is never null');
select col_default_is('public', 'media_assets', 'show_in_gallery', 'true', 'existing and new assets stay in the gallery by default');

insert into public.media_assets (id, storage_path, mime_type, bytes, alt_text, subject_age_group, consent_status, status)
values ('9f150000-0000-4000-8000-000000000001', 'photos/p6015-flyer.jpg', 'image/jpeg', 1024, 'Flyer uji', 'general', 'approved', 'published');
select is((select show_in_gallery from public.media_assets where id = '9f150000-0000-4000-8000-000000000001'), true, 'an asset inserted without the column is in the gallery');

insert into public.worship_services (id, service_type, service_date, start_time, location, status, small_group, flyer_asset_id)
values ('9f150000-0000-4000-8000-000000000002', 'kelompok_kecil', '2031-01-03', '19:00', 'Rumah Kel. Contoh', 'draft', 'Contoh', '9f150000-0000-4000-8000-000000000001');
select is((select small_group from public.worship_services where id = '9f150000-0000-4000-8000-000000000002'), 'Contoh', 'the small group is stored');

delete from public.media_assets where id = '9f150000-0000-4000-8000-000000000001';
select is((select flyer_asset_id from public.worship_services where id = '9f150000-0000-4000-8000-000000000002'), null, 'deleting the flyer asset clears the link instead of blocking');

select * from finish();
rollback;
