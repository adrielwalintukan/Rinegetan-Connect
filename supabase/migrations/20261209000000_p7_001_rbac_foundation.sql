-- supabase/migrations/20261209000000_p7_001_rbac_foundation.sql
-- P7-001 RBAC foundation: roles, a permission catalog ('modul.aksi') and a role x permission matrix, read by
-- private.has_permission(). The old role values stay as role codes (admin = Superadmin, editor = Editor konten),
-- so existing accounts, functions and fixtures keep working. Effective rights do not change for admin or editor.

-- 1. Roles, catalog, matrix -------------------------------------------------------------------------------

create table public.roles (
  code text primary key check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null unique check (char_length(name) between 1 and 60 and name = btrim(name)),
  description text check (description is null or (char_length(description) between 1 and 300 and description = btrim(description))),
  is_system boolean not null default false,
  position integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger roles_set_updated_at before update on public.roles
for each row execute function private.set_updated_at();

create table public.permissions (
  code text primary key check (code ~ '^[a-z_]+\.[a-z_]+$'),
  module text not null,
  label text not null,
  sensitive boolean not null default false,
  position integer not null
);

create table public.role_permissions (
  role_code text not null references public.roles(code) on update cascade on delete cascade,
  permission_code text not null references public.permissions(code) on delete cascade,
  primary key (role_code, permission_code)
);

insert into public.roles (code, name, description, is_system, position) values
  ('admin', 'Superadmin', 'Semua hak, termasuk mengatur hak akses.', true, 1),
  ('editor', 'Editor konten', 'Mengelola konten, jadwal, pelajaran, media, dan Pelayan Jemaat tanpa menghapus.', true, 2),
  ('pastoral', 'Pastoral', 'Permohonan doa, kunjungan, dan minat belajar.', false, 3),
  ('ketua_jemaat', 'Ketua Jemaat', 'Melihat semua modul, data pastoral, dan log audit.', false, 4),
  ('sekretaris_jemaat', 'Sekretaris Jemaat', 'Hak Editor konten, menghapus data jemaat, dan melihat log audit.', false, 5),
  ('bendahara', 'Bendahara', 'Dasbor saja sampai modul keuangan dibuat.', false, 6);

insert into public.permissions (code, module, label, sensitive, position) values
  ('dasbor.lihat', 'Dasbor', 'Membuka Portal Staff dan dasbor', false, 1),
  ('dasbor.statistik', 'Dasbor', 'Melihat statistik kunjungan situs', false, 2),
  ('konten.lihat', 'Pengumuman dan Kegiatan', 'Melihat', false, 10),
  ('konten.kelola', 'Pengumuman dan Kegiatan', 'Menambah, mengubah, dan menerbitkan', false, 11),
  ('konten.hapus', 'Pengumuman dan Kegiatan', 'Menghapus permanen', false, 12),
  ('ibadah.lihat', 'Ibadah dan Jadwal', 'Melihat', false, 20),
  ('ibadah.kelola', 'Ibadah dan Jadwal', 'Menambah, mengubah, dan menerbitkan', false, 21),
  ('ibadah.hapus', 'Ibadah dan Jadwal', 'Menghapus permanen', false, 22),
  ('pelajaran.lihat', 'Pelajari Alkitab', 'Melihat', false, 30),
  ('pelajaran.kelola', 'Pelajari Alkitab', 'Menambah, mengubah, menerbitkan, dan mengimpor', false, 31),
  ('pelajaran.hapus', 'Pelajari Alkitab', 'Menghapus permanen', false, 32),
  ('pelajaran.setujui_impor', 'Pelajari Alkitab', 'Menyetujui impor pelajaran', false, 33),
  ('media.lihat', 'Media dan Banner', 'Melihat', false, 40),
  ('media.kelola', 'Media dan Banner', 'Mengunggah, mengubah, menerbitkan, dan mengatur banner', false, 41),
  ('media.hapus', 'Media dan Banner', 'Menghapus permanen', false, 42),
  ('jemaat.lihat', 'Pelayan Jemaat', 'Melihat', false, 50),
  ('jemaat.kelola', 'Pelayan Jemaat', 'Menambah, mengubah, menerbitkan, dan mengimpor', false, 51),
  ('jemaat.hapus', 'Pelayan Jemaat', 'Menghapus permanen', false, 52),
  ('pastoral.doa', 'Pastoral', 'Permohonan doa', true, 60),
  ('pastoral.kunjungan', 'Pastoral', 'Permintaan kunjungan', true, 61),
  ('pastoral.minat', 'Pastoral', 'Minat belajar Alkitab', true, 62),
  ('pastoral.bersihkan', 'Pastoral', 'Membersihkan data pastoral kedaluwarsa', true, 63),
  ('notifikasi.kelola', 'Notifikasi Jemaat', 'Melihat dan mengirim notifikasi', false, 70),
  ('audit.lihat', 'Log Audit', 'Melihat log audit', false, 80),
  ('staf.kelola', 'Kelola Staf', 'Mengundang, menonaktifkan, dan mengganti peran staf', false, 90),
  ('hak_akses.kelola', 'Hak Akses', 'Mengatur peran dan hak akses', false, 100);

insert into public.role_permissions (role_code, permission_code)
select 'editor', code from public.permissions
 where code in ('dasbor.lihat', 'dasbor.statistik', 'konten.lihat', 'konten.kelola', 'ibadah.lihat', 'ibadah.kelola',
                'pelajaran.lihat', 'pelajaran.kelola', 'media.lihat', 'media.kelola', 'jemaat.lihat', 'jemaat.kelola', 'notifikasi.kelola')
union all
select 'pastoral', code from public.permissions
 where code in ('dasbor.lihat', 'pastoral.doa', 'pastoral.kunjungan', 'pastoral.minat', 'jemaat.lihat')
union all
select 'ketua_jemaat', code from public.permissions
 where code like '%.lihat' or code in ('dasbor.statistik', 'pastoral.doa', 'pastoral.kunjungan', 'pastoral.minat')
union all
select 'sekretaris_jemaat', permission_code from (values
  ('dasbor.lihat'), ('dasbor.statistik'), ('konten.lihat'), ('konten.kelola'), ('ibadah.lihat'), ('ibadah.kelola'),
  ('pelajaran.lihat'), ('pelajaran.kelola'), ('media.lihat'), ('media.kelola'), ('jemaat.lihat'), ('jemaat.kelola'),
  ('notifikasi.kelola'), ('jemaat.hapus'), ('audit.lihat')) as v(permission_code)
union all
select 'bendahara', 'dasbor.lihat';

-- Readable by signed-in users (the Portal Staff shows role names); written only by later SECURITY DEFINER functions.
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
revoke all on table public.roles, public.permissions, public.role_permissions from public, anon, authenticated;
grant select on table public.roles, public.permissions, public.role_permissions to authenticated;
create policy roles_select_authenticated on public.roles for select to authenticated using (true);
create policy permissions_select_authenticated on public.permissions for select to authenticated using (true);
create policy role_permissions_select_authenticated on public.role_permissions for select to authenticated using (true);

-- 2. staff_roles.role: enum -> text that names a role -------------------------------------------------------

alter table public.staff_roles alter column role type text using role::text;
alter table public.staff_roles
  add constraint staff_roles_role_fkey foreign key (role) references public.roles(code) on update cascade on delete restrict;

-- The two existing helpers compared against the enum; they now compare text (same meaning).
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id
    where staff_role.user_id = (select auth.uid())
      and staff_role.role = 'admin'
      and profile.is_active
  );
$$;

create or replace function private.is_editor_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id
    where staff_role.user_id = (select auth.uid())
      and staff_role.role in ('admin', 'editor')
      and profile.is_active
  );
$$;

-- 3. Permission checks --------------------------------------------------------------------------------------

-- True when the signed-in account is active and its role grants p_code. Superadmin (admin) has every code.
create function private.has_permission(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id and profile.is_active
    where staff_role.user_id = (select auth.uid())
      and (
        (staff_role.role = 'admin' and exists (select 1 from public.permissions where code = p_code))
        or exists (
          select 1 from public.role_permissions as rp
          where rp.role_code = staff_role.role and rp.permission_code = p_code
        )
      )
  );
$$;
revoke all on function private.has_permission(text) from public, anon;
grant execute on function private.has_permission(text) to authenticated;

-- The signed-in account's permission codes, for the Portal Staff server; empty when not active staff.
create function public.my_permissions()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(p.code order by p.position), '{}'::text[])
  from public.permissions as p
  where exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id and profile.is_active
    where staff_role.user_id = (select auth.uid())
      and (staff_role.role = 'admin'
        or exists (select 1 from public.role_permissions as rp where rp.role_code = staff_role.role and rp.permission_code = p.code))
  );
$$;
revoke all on function public.my_permissions() from public, anon;
grant execute on function public.my_permissions() to authenticated;
