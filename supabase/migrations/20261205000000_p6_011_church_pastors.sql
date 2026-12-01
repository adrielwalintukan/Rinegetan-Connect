-- Migration: 20261205000000_p6_011_church_pastors.sql
-- Adds "pendeta" (the pastors serving the congregation) as a category of public.church_assignments.
-- A new migration, not an edit of p6_008, so history stays append-only. Pastors carry no unit, like majelis and diakon.
alter table public.church_assignments drop constraint church_assignments_category_check;
alter table public.church_assignments
  add constraint church_assignments_category_check
  check (category in ('pendeta', 'pimpinan', 'majelis', 'departemen', 'diakon', 'diakones'));
