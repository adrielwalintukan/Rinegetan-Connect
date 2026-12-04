-- supabase/tests/p6_016_banner_slots.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.

insert into public.media_assets (id, storage_path, mime_type, bytes, alt_text, subject_age_group, consent_status, status)
values ('9f160000-0000-4000-8000-000000000001', 'photos/p6016-banner.jpg', 'image/jpeg', 1024, 'Banner uji', 'general', 'approved', 'published');

select lives_ok($$insert into public.site_section_media (section_key, asset_id) values
  ('home_visit', '9f160000-0000-4000-8000-000000000001'),
  ('home_card_visit', '9f160000-0000-4000-8000-000000000001'),
  ('home_card_prayer', '9f160000-0000-4000-8000-000000000001'),
  ('home_card_study', '9f160000-0000-4000-8000-000000000001')$$, 'the visit photo and the three home cards have banner slots');

select throws_ok($$insert into public.site_section_media (section_key, asset_id) values ('home_welcome', '9f160000-0000-4000-8000-000000000001')$$,
  '23514', null, 'the unused welcome slot is gone');

select lives_ok($$insert into public.site_section_media (section_key, asset_id) values ('sekolah_sabat', '9f160000-0000-4000-8000-000000000001')$$,
  'existing slots keep working');

select * from finish();
rollback;
