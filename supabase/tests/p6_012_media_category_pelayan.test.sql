-- supabase/tests/p6_012_media_category_pelayan.test.sql
begin;
select no_plan();
select ok(exists (select 1 from pg_enum where enumtypid = to_regtype('public.media_category') and enumlabel = 'pelayan'), 'media_category has pelayan');
select lives_ok($$ insert into public.media_assets (storage_path, mime_type, bytes, alt_text, category)
  values ('derivatives/2031/01/uji-pelayan.jpg', 'image/jpeg', 1000, 'Foto Contoh', 'pelayan') $$, 'an asset can be filed under pelayan');
select is((select category::text from public.media_assets where storage_path = 'derivatives/2031/01/uji-pelayan.jpg'), 'pelayan', 'the category is kept');
select * from finish();
rollback;
