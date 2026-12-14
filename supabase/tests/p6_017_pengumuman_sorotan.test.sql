begin;
select no_plan();
select col_type_is('public','events','announce','boolean','centang kegiatan');
select col_not_null('public','events','announce','wajib boolean');
select col_type_is('public','announcements','visible_until','date','tanggal batas');
select col_is_null('public','announcements','visible_until','batas opsional');

insert into public.events(title,slug,summary,starts_at,ends_at,status,published_at)
values ('Uji','uji-p6017','Contoh',now(),now()+interval '1 hour','published',now());
insert into public.announcements(title,slug,summary,body,status,published_at)
values ('Uji','uji-p6017','Contoh','Isi','published',now());
insert into auth.users(id,email) values ('96170000-0000-4000-8000-000000000001','uji6017@example.invalid');
insert into public.profiles(id,display_name,is_active) values ('96170000-0000-4000-8000-000000000001','Uji',true);
insert into public.staff_roles(user_id,role) values ('96170000-0000-4000-8000-000000000001','editor');
delete from public.role_permissions where role_code='editor' and permission_code='konten.kelola';
set local role authenticated;
select set_config('request.jwt.claim.sub','96170000-0000-4000-8000-000000000001',true);
with changed as (update public.events set announce=true where slug='uji-p6017' returning id)
select is(count(*),0::bigint,'editor tanpa izin tidak bisa mengumumkan') from changed;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
select results_eq($$select announce from public.events where slug='uji-p6017'$$,$$select false$$,'anon membaca default kegiatan');
select results_eq($$select visible_until from public.announcements where slug='uji-p6017'$$,$$select null::date$$,'anon membaca default pengumuman');
select * from finish();
rollback;
