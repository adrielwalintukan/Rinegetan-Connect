-- supabase/tests/p6_011_church_pastors.test.sql
begin;
select no_plan();
-- Synthetic fixtures only (no real congregation names); everything is rolled back.
insert into public.church_people (id, full_name, honorific) values ('a1000000-0000-4000-8000-000000000001', 'Pendeta Contoh', 'Pdt.');

select lives_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role, position, status)
  values (2031, 'a1000000-0000-4000-8000-000000000001', 'pendeta', '', 'Pendeta', 1, 'draft') $$, 'pendeta is an accepted category');
select throws_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role)
  values (2031, 'a1000000-0000-4000-8000-000000000001', 'pendeta', 'Gembala', 'Pendeta') $$, '23514', null, 'pendeta carries no unit');
select throws_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role)
  values (2031, 'a1000000-0000-4000-8000-000000000001', 'gembala', '', 'Pendeta') $$, '23514', null, 'unknown categories are still rejected');
select lives_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role, position)
  values (2031, 'a1000000-0000-4000-8000-000000000001', 'majelis', '', 'Ex Officio', 1) $$, 'the other categories keep working');

select * from finish();
rollback;
