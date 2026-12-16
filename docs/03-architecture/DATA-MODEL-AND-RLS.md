# Model Data dan Row Level Security

## Prinsip model

- UUID sebagai primary key; timestamp memakai timestamptz dalam UTC.
- Setiap content record memiliki created_at, updated_at, created_by, updated_by, dan status bila layak dipublikasikan.
- ID dan slug bersifat stabil. Slug unik hanya dalam ruang lingkup jenis kontennya.
- Foreign key eksplisit, CHECK constraint untuk enum/status, dan indeks berdasarkan pola query.
- Tidak menyimpan data yang tidak diperlukan. Data sensitif dipisah dari konten publik.

## Tabel inti Phase 2

| Tabel | Tujuan | Akses publik |
| --- | --- | --- |
| profiles | Nama staff minimum dan status aktif, satu banding satu dengan auth.users | Tidak |
| staff_roles | Satu role Admin atau Editor per profil | Tidak |
| audit_logs | Mutasi staff yang dapat ditelusuri | Tidak |
| announcements | Pengumuman dengan lifecycle | Hanya Published |
| events | Kegiatan one-off/rentang waktu/department | Hanya Published |
| schedules | Aturan jadwal mingguan | Hanya Published aktif |
| schedule_exceptions | Penambahan/perubahan/pembatalan pada tanggal tertentu | Hanya Published aktif |
| departments | Informasi departemen gereja | Hanya Published |
| media_albums | Album galeri; relasi opsional ke event/department | Hanya Published |
| media_assets | Foto/doc/thumbnail dan metadata aman | Hanya Published + consent |
| album_assets | Urutan aset dalam album | Hanya melalui album/aset publik |
| public_download_jobs | Permintaan ZIP album/kategori yang dibatasi | Tidak |
| settings | Konfigurasi gereja non-rahasia dan versi kebijakan | Baca selektif atau server-rendered |

### Tabel Phase 3

P3-001 menyediakan courses dan course_lessons; P3-003 menambah course_imports; P3-004 menambah study_interest_leads dan form_rate_events; P3-005 menambah prayer_requests dan visitor_submissions (lihat bawah). Persetujuan lead disimpan di baris lead; `consent_records` tetap khusus persetujuan foto media.

### Tabel Phase 4–5

sabbath_content_cache, sabbath_offline_manifests, notification_preferences, push_subscriptions, notification_deliveries. Progres pelajaran tidak menjadi tabel karena tetap lokal di browser.

### Tabel WhatsApp (keputusan 11-12-2026)

Migration: `20261213000000_p7_003_whatsapp.sql`. Keputusan dan rancangan: [spec WAHA](../superpowers/specs/2026-12-11-whatsapp-waha-design.md).

| Tabel | Isi | Akses |
| --- | --- | --- |
| whatsapp_settings | Satu baris: group_chat_id, group_name, group_bot_id (id nomor bot yang melihat grup; diisi saat grup dipilih dan saat nomor bot diganti), updated_by, updated_at | Hanya Admin |
| whatsapp_recipients | Penerima notifikasi staf: id, name, phone (dinormalisasi dan divalidasi format Indonesia), notify_prayer, notify_visit, notify_study_interest, active, created_at, updated_at. Tidak terhubung ke profiles, karena penerima boleh bukan pengguna portal | Hanya Admin |
| whatsapp_messages | Log kirim: id, kind (staff_notification, group_post, test, petugas), source_table (prayer_requests, visitor_submissions, study_interest_leads, announcements, worship_services, events), contact_id (FK ke kontak_petugas, `on delete set null`), source_id, recipient_id atau chat_id (untuk notifikasi staf berisi nomor lengkap penerima `62…@c.us`; untuk group_post berisi id grup), status (sent, failed), error (ringkas, maksimal 200 karakter), sent_by, created_at | Hanya Admin; Editor hanya membaca baris group_post; baris `petugas` hanya untuk pemegang `hak_akses.kelola`. Baris log belum dihapus otomatis (titik terbuka); `chat_id` baris `petugas` disamarkan oleh pembersihan harian |
| kontak_petugas | Nomor petugas per ibadah atau kegiatan: id, worship_service_id atau event_id (tepat salah satu, `on delete cascade`), role, name, phone (`62…@c.us`, divalidasi), position, created_at, updated_at. Unik per (sumber, role, name). Ditulis lewat `save_kontak_petugas()` (SECURITY INVOKER). Dihapus 7 hari setelah acara oleh `purge_expired_kontak_petugas()` (hanya `service_role`) | Baris ibadah: `ibadah.kelola`; baris kegiatan: `konten.kelola`; tanpa akses anon |

- Log tidak menyimpan isi pesan. Pesan yang gagal dikirim ulang dengan menyusun teksnya lagi dari baris sumber.
- Penulisan dari server memakai admin client. Setiap perubahan pengaturan dan penerima masuk `audit_logs` mengikuti `lib/staff/audit.mjs`, dengan nomor penerima hanya empat digit terakhir.
- Tabel, RLS, dan RPC baru wajib diuji dengan pgTAP.

## Bentuk record penting

### courses dan course_lessons (P3-001)

Course menyimpan id UUID, title (1–200 karakter, terpangkas), slug (1–220, huruf kecil/angka/tanda hubung, unik global), summary (maksimal 500, terpangkas, default kosong), status (default Draft), published_at, created_at, updated_at, created_by, dan updated_by. Course kosong boleh Published.

Batas teks menghitung Unicode code point, sama dengan `char_length` PostgreSQL; emoji suplementer dihitung satu karakter. Pemangkasan tepi judul/ringkasan mengikuti ECMAScript `String.trim`: U+0009–000D, U+0020, U+00A0, U+1680, U+2000–200A, U+2028–2029, U+202F, U+205F, U+3000, U+FEFF. Whitespace di tengah teks dipertahankan; U+0085 dan U+200B tidak termasuk himpunan trim. Server menormalkan input form; constraint menolak input Data API yang belum terpangkas atau judul yang hanya whitespace. Migration lanjutan `20261021000000_p3_001_course_whitespace.sql` menambah pemeriksaan eksplisit tanpa mengubah migration 19 Oktober yang telah diterapkan lokal.

Daftar staff membaca seluruh course/lesson melalui halaman maksimum 500 baris per request memakai client sesi/RLS. Course diurutkan menurut created_at menurun lalu id; lesson menurut course_id, position, lalu id. Kegagalan halaman mana pun menggagalkan koleksi dengan pesan aman, sehingga data parsial tidak tampil sebagai daftar lengkap.

Lesson menambah course_id wajib (`ON DELETE RESTRICT`), body berupa teks berparagraf (maksimal 50.000 karakter, default kosong), dan position integer positif. Slug dan position unik dalam course; nomor urut boleh bercelah. Body Published harus berisi karakter selain whitespace. HTML/Markdown tidak dirender sebagai markup. Constraint unique `(course_id, slug)` dan `(course_id, position)` sekaligus melayani pencarian anak; tidak ada indeks duplikat.

Pemeriksaan body Published memakai himpunan `String.trim` eksplisit yang sama: BOM saja ditolak pada insert/revisi Published; U+0085 dan U+200B tetap teks non-trim seperti pada server. Pemeriksaan ini mengganti kelas whitespace locale pada migration lanjutan 21 Oktober; body tidak dipaksa terpangkas untuk caller Data API selama tetap berisi teks non-trim.

ID tidak dapat diubah dan lesson tidak dapat dipindah ke course lain. Slug boleh disunting sebelum publikasi pertama, lalu terkunci meski kembali Draft/Archived. Trigger `private.prepare_course_content()` mengabaikan metadata kiriman caller: database mengisi actor dari sesi, waktu insert/update, dan published_at pertama; created_at/created_by serta published_at pertama dipertahankan saat update. FK actor memakai `ON DELETE SET NULL`; pembersihan FK hanya dapat mengosongkan referensi lama yang benar-benar sudah tidak ada pada auth.users. Konten dan atribusi actor lain tetap bertahan saat akun staff dihapus.

| Persona | Baca course/lesson | Buat/ubah/publish/archive | Hapus permanen |
| --- | --- | --- | --- |
| anon, Auth tanpa role, staff nonaktif | Course Published; lesson Published dengan induk Published | Tidak | Tidak |
| Editor aktif | Semua status | Ya | Tidak |
| Admin aktif | Semua status | Ya | Ya, course harus tanpa lesson |

RLS lesson memeriksa status induk di database, termasuk lookup langsung melalui ID. Mengembalikan induk ke Draft/Archived segera menyembunyikan anak Published; publikasi ulang menampilkannya kembali tanpa mengubah status anak. Revisi konten Published mempertahankan status dan langsung terbaca publik jika induknya Published. Grants anon hanya meliputi kolom publik eksplisit, tanpa created_by/updated_by; pembaca publik wajib menggunakan proyeksi tersebut.

Trigger terpisah `private.record_course_content_audit()` mencatat `content.created`, `content.updated`, `content.status_changed`, dan `content.deleted`, dengan entity_type `courses`/`course_lessons`, actor sesi, status, course_id dan posisi lama/baru yang relevan. Setiap UPDATE menyertakan array `changed_fields` terurut dari allowlist `title`, `slug`, `summary`, `status`, serta `body`, `position` khusus lesson; hanya nama field yang benar-benar berubah dicatat, tanpa menyalin isi summary/body lama atau baru. Metadata otomatis dan identifier tidak termasuk; no-op menghasilkan `[]`. Perubahan status bersamaan dengan field lain tetap memakai `content.status_changed`. Delete mencatat alasan standar `Penghapusan permanen course oleh Admin` atau `Penghapusan permanen lesson oleh Admin` dalam transaksi yang sama, tanpa RPC alasan terpisah. Audit tetap hanya dapat dibaca Admin dan tidak dapat ditulis langsung oleh role Data API. Kedua fungsi trigger memiliki search_path kosong dan executable grant dicabut dari PUBLIC/anon/authenticated; SECURITY DEFINER metadata hanya digunakan untuk pemeriksaan lifecycle FK Auth.

### course_imports (P3-003)

Staging impor course; hasil impor masuk `courses`/`course_lessons` hanya setelah Admin menyetujui. Kolom: id, status (`pending`/`approved`/`rejected`, default `pending`), payload (jsonb), course_title, course_slug, lesson_count (1-100), source_name/source_url/rights_holder, license_name/license_url/license_notes, created_by/created_at, reviewed_by/reviewed_at, review_note (wajib saat `rejected`), course_id (FK `courses` ON DELETE SET NULL, terisi saat `approved`).

- Constraint: payload maksimal 2.097.152 byte, `payload->'lessons'` array 1-100 sama dengan lesson_count, slug dan title payload sama dengan `course_slug`/`course_title` (constraint `course_imports_course_match`); `course_imports_payload_contract` menegakkan kontrak parser di database (format, `language = id`, kunci yang diizinkan, panjang teks, slug, URL `https://`, posisi dan slug lesson unik) sehingga insert langsung lewat Data API tidak melewati validasi; partial unique index pada course_slug untuk `pending`.
- Trigger insert memaksa `pending`, `created_by = auth.uid()`, mengosongkan field keputusan, dan menolak slug yang sudah ada di `courses`. Trigger update menolak perubahan payload, sumber/lisensi, metadata pembuat, dan transisi selain `pending` ke `approved`/`rejected`. Audit `course_import.created/approved/rejected` tanpa payload.
- RLS/grant: anon tanpa akses; authenticated memiliki select/insert/update tanpa delete. Select dan insert untuk Editor/Admin; update hanya Admin dan hanya untuk penolakan (`rejected`, `review_note` terisi, `course_id` kosong).
- `public.approve_course_import(p_import_id uuid) returns uuid`: SECURITY DEFINER, `search_path` kosong, execute hanya untuk authenticated, menolak non-Admin. Mengunci baris (`for update`), mensyaratkan `pending`, lalu dalam satu transaksi membuat course dan lesson Draft (hanya title, slug, summary, body, position) dan menandai impor `approved` dengan `course_id`. Pelanggaran slug membatalkan seluruh transaksi.

Migration: `20261025000000_p3_003_course_imports.sql`. Panduan operasi: [CONTENT-OPERATIONS](../04-delivery/CONTENT-OPERATIONS.md).

### study_interest_leads dan form_rate_events (P3-004)

Lead minat belajar dari form publik. Kolom: id, name (1-100), contact (1-254, email sederhana atau nomor telepon 8-15 digit), message (0-1000, default kosong), status (`new`/`contacted`/`closed`, default `new`), consent_version, consented_at, created_at, handled_by (FK `auth.users` ON DELETE SET NULL), handled_at. Teks terpangkas dibatasi constraint.

- Ditulis hanya oleh route server `POST /api/minat-belajar` dengan server key; anon dan authenticated tidak punya grant insert.
- RLS/grant: authenticated hanya select/update, keduanya untuk Admin aktif (`private.is_admin()`); tidak ada delete untuk role mana pun; baris hanya keluar lewat `purge_expired_pastoral_data()` (P3-006, lihat di bawah) atau SQL cadangan [runbook retensi dan penghapusan lead](../04-delivery/RETENTION-DELETION-RUNBOOK.md).
- Trigger: insert memaksa `new` tanpa penanganan; update hanya boleh mengubah status dan mengisi handled_by/handled_at, selain itu `study_interest_immutable`; update yang mengirim ulang status yang sama (retry atau tampilan basi) mempertahankan handled_by/handled_at lama karena audit tidak mencatat update tanpa perubahan status; pembersihan ON DELETE SET NULL handled_by diizinkan. Audit `study_interest.created`/`study_interest.status_changed` hanya berisi status, tanpa nama, kontak, atau pesan.
- `form_rate_events` (form, ip_hash, created_at) tanpa grant untuk role mana pun; diakses hanya lewat `public.check_form_rate(form, ip_hash, limit, window)` (SECURITY DEFINER, execute hanya service_role) yang menghapus event lebih tua dari 24 jam dan mengunci per hash. ip_hash adalah HMAC-SHA256 IP berkunci server (32 hex).

Migration: `20261026000000_p3_004_study_interest.sql`, `20261103000000_p3_004_study_interest_same_status.sql`.

### prayer_requests dan visitor_submissions (P3-005)

- `prayer_requests`: id, name (0-100, opsional), contact (0-254; bila diisi email sederhana atau telepon 8-15 digit), request (1-2000), wants_contact (hanya benar bila contact diisi, constraint `prayer_requests_contact_for_reply`), status (`new`/`prayed`/`closed`), consent_version, consented_at, created_at, handled_by (FK `auth.users` ON DELETE SET NULL), handled_at.
- `visitor_submissions`: id, name (1-100), contact (1-254, format sama dengan P3-004), visit_date (date opsional; "tidak lampau" diperiksa route agar baris lama tetap valid), party_size (1-20 opsional), message (0-1000), status (`new`/`contacted`/`closed`), kolom consent dan penanganan yang sama.
- Ditulis hanya oleh route `POST /api/doa` dan `POST /api/kunjungan` dengan server key. `service_role` hanya insert (hak default dicabut eksplisit); authenticated select/update untuk Admin aktif (`private.is_admin()`); tidak ada delete untuk role mana pun; anon dan Editor tanpa akses.
- Trigger generik `private.prepare_pastoral_row(pesan)` memaksa `new` saat insert dan hanya mengizinkan perubahan status (`prayer_request_immutable`/`visitor_submission_immutable`), dengan pembersihan ON DELETE SET NULL yang sama. Mengirim ulang status yang sama mempertahankan handled_by/handled_at lama dan tidak menambah audit. `private.record_pastoral_audit(prefix)` mencatat `prayer_request.created`/`.status_changed` dan `visitor_submission.created`/`.status_changed` dengan status saja.
- `form_rate_events.form` kini menerima `prayer`, `prayer_attempt`, `visit`, dan `visit_attempt`; `check_form_rate` tidak berubah.
- Penghapusan mingguan pada cut-off 24 bulan dikurangi 120 hari lewat fungsi P3-006 di bawah, dengan SQL [runbook retensi](../04-delivery/RETENTION-DELETION-RUNBOOK.md) sebagai cadangan.

Migration: `20261102000000_p3_005_prayer_visit.sql`.

### Retensi dan audit akses pastoral (P3-006)

Tanpa tabel, kolom, atau grant `DELETE` baru. Ketiga fungsi publik memakai `SECURITY DEFINER`, `search_path` kosong, menolak non-Admin aktif dengan `42501` (`pastoral_admin_only`), execute dicabut dari `public`/`anon`/`service_role` dan diberikan hanya ke `authenticated`.

- `private.pastoral_retention_cutoff()`: `now() - interval '24 months' + interval '120 days'`, satu-satunya sumber cut-off; tidak dapat dieksekusi role Data API.
- `public.expired_pastoral_counts()`: jumlah baris `study_interest_leads`, `prayer_requests`, `visitor_submissions` sebelum cut-off.
- `public.purge_expired_pastoral_data()`: menghapus semua baris sebelum cut-off di ketiga tabel dalam satu transaksi dan mencatat `study_interest.purged`, `prayer_request.purged`, `visitor_submission.purged` (entity_type nama tabel, entity_id null, `{deleted, cutoff}`), termasuk bila 0.
- `public.record_pastoral_access(int, int, int)`: satu `pastoral.viewed` (entity_type `pastoral_data`, entity_id null) berisi jumlah baris per tabel, masing-masing 0-50; nilai lain `23514` (`pastoral_access_count_invalid`). Portal memanggilnya setelah memuat data dan tidak menampilkan data bila gagal.

Migration: `20261103010000_p3_006_pastoral_retention.sql`.

### events

Memuat title, slug, summary, body, starts_at, ends_at, all_day, timezone, venue, department_id, cover_asset_id, status, published_at. Validasi: ends_at tidak boleh sebelum starts_at; timezone default Asia/Makassar.

### announcements (cover_asset_id, 11-12-2026)

Migration `20261213000000_p7_003_whatsapp.sql` menambah `cover_asset_id` (FK ke `media_assets`, sama seperti `events`). Sebelumnya tabel `announcements` belum memiliki gambar. Aturan consent media untuk sampul acara berlaku juga untuk pengumuman, dan halaman pengumuman publik menampilkan flyer bila ada.

### schedules dan schedule_exceptions

Schedule menyimpan day_of_week, start_local_time, end_local_time opsional, title, location, department_id, active_from, active_until, dan status. Exception menunjuk schedule opsional atau berdiri sendiri, memiliki exception_date, kind (override/add/cancel), dan detail. Tampilan kalender menghitung recurrence di server dengan zona Asia/Makassar, kemudian mengubah hasil ke UTC bila diperlukan.

### media_albums dan media_assets

Album: title, slug, category, event_id opsional, department_id opsional, occurred_on, description, cover_asset_id, status, public_download_enabled.

Aset: storage_path, mime_type, bytes, width, height, alt_text, caption, captured_at opsional, processing_state, public_download_enabled, consent_status, consent_recorded_at, consent_recorded_by, subject_age_group, hidden_at, hidden_reason. Geolocation dan EXIF tidak disimpan/ditampilkan dari derivative publik.

Status consent minimum: pending, approved, rejected, revoked. Aset yang revoked atau hidden tidak boleh muncul di query publik maupun paket unduhan.

## Relasi

~~~text
profiles ──1:1── auth.users
profiles ──1:1── staff_roles
profiles ──1:N── audit_logs

departments ──1:N── events
departments ──1:N── schedules
events ──0:N── media_albums
departments ──0:N── media_albums
media_albums ──N:M── media_assets melalui album_assets
media_assets ──1:N── consent_records
courses ──1:N── course_lessons (RESTRICT)
course_imports ──0:1── courses (SET NULL)
study_interest_leads ──0:1── auth.users melalui handled_by (SET NULL)
~~~

Gunakan soft archive untuk konten. Penghapusan permanen melakukan pemeriksaan relasi, penghapusan object Storage yang aman, dan audit log; hanya Admin.

## Matriks RLS

| Sumber data | anon | Editor | Admin |
| --- | --- | --- | --- |
| Konten publik | SELECT Published saja | CRUD seluruh konten publik | CRUD + permanent delete |
| Draft/Archived publik | Tidak | SELECT/CRUD | SELECT/CRUD |
| Album/aset | SELECT jika Published, consent approved, tidak hidden | CRUD termasuk upload | CRUD termasuk hide/purge |
| profiles/staff_roles | Tidak | Baca profil sendiri minimum | Kelola staff/role |
| audit_logs | Tidak | Tidak | SELECT |
| schedules/settings publik | SELECT filter Published | CRUD relevan | CRUD |
| course_imports | Tidak | SELECT/INSERT | SELECT/INSERT + tolak; setujui lewat fungsi approve |
| prayer_requests/visitor_submissions/leads | Tidak | Tidak | CRUD/ekspor terkontrol |
| whatsapp_settings, whatsapp_recipients | Tidak | Tidak | Hanya Admin |
| whatsapp_messages | Tidak | SELECT jenis `group_post` saja | Hanya Admin; penulisan dari server |
| kontak_petugas | Tidak | Ibadah: CRUD bila punya `ibadah.kelola`; kegiatan: CRUD bila punya `konten.kelola` | Sama menurut hak yang dimiliki; tanpa hak itu 0 baris |
| storage object | Read jika metadata mengizinkan | Scoped upload/edit | Scoped full control |

Policy publik tidak boleh menggunakan kondisi sekadar status Published jika aset foto consent-nya belum approved atau ter-hidden. Policy dan query server harus sama-sama menerapkan kondisi ini.

## Implementasi otorisasi

1. RLS aktif untuk setiap tabel exposed. Revoke seluruh grant awal untuk anon dan authenticated.
2. Berikan kembali SELECT anonim hanya untuk tabel/kolom konten yang benar-benar publik.
3. Buat fungsi helper security definer yang sempit, misalnya is_admin() dan is_editor_or_admin(), dengan search_path tetap dan tanpa parameter dari klien.
4. Role dibaca dari staff_roles milik auth.uid(); jangan dari raw user metadata.
5. Masing-masing tabel mendapat policy per operasi: SELECT, INSERT, UPDATE, DELETE. Jika beberapa persona berbagi operasi yang sama, gabungkan predicate dalam satu permissive policy agar tidak memunculkan `multiple_permissive_policies`.
6. View publik harus dibuat aman; view tidak otomatis mewarisi RLS pada cara yang aman.
7. Setiap migration berisi tabel + RLS + grants + policy + test dalam satu perubahan.

Supabase menegaskan bahwa tabel pada schema exposed tanpa RLS dapat diakses oleh role yang mempunyai grant; grants dan policy harus diperiksa bersama. Lihat [panduan RLS Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Indeks minimum

| Tabel | Indeks |
| --- | --- |
| announcements | (status, published_at desc), unique(slug) |
| events | (status, starts_at), (department_id, starts_at), unique(slug) |
| schedules | (status, day_of_week, active_from) |
| schedule_exceptions | (exception_date, status), (schedule_id, exception_date) |
| media_albums | (status, occurred_on desc), (category, status, occurred_on desc), unique(slug) |
| media_assets | (processing_state, consent_status, hidden_at), (created_at desc) |
| album_assets | unique(album_id, asset_id), (album_id, position) |
| audit_logs | (actor_id, occurred_at desc), (entity_type, entity_id, occurred_at desc) |

Tambah indeks hanya sesudah melihat pola query dan EXPLAIN ANALYZE pada data representatif. Hindari indeks duplikat dan indeks untuk kolom ber-cardinality rendah tanpa predicate yang tepat.

## Kontrak audit

Audit mencatat action, actor_id, entity_type, entity_id, occurred_at, request correlation ID, serta delta terredaksi. Jangan catat password, token, payload doa lengkap, nomor telepon lengkap, atau URL bertanda tangan di audit log. Audit pastoral P3-006 (`pastoral.viewed`, `*.purged`) hanya berisi jumlah dan cut-off, tanpa id baris. Perubahan penerima dan pengaturan WhatsApp juga hanya mencatat empat digit terakhir nomor (keputusan 11-12-2026).

## Lifecycle staff P2-203

Mutasi staff tidak dilakukan melalui `insert`, `update`, atau `delete` Data API dari browser. Migration P2-203 menyediakan RPC berikut pada schema `public`:

| RPC | Caller | Hasil |
| --- | --- | --- |
| `bootstrap_first_admin(text)` | Auth user pertama, saat belum ada role | Membuat profile Admin dan audit `staff.bootstrapped` satu kali |
| `provision_invited_editor(uuid, text)` | Admin aktif | Memasangkan Auth user yang sudah diundang sebagai Editor dan audit `staff.invited` |
| `deactivate_staff(uuid, text)` | Admin aktif | Menonaktifkan Editor dan audit `staff.deactivated` |

RPC memakai `SECURITY DEFINER`, `SET search_path = ''`, nama schema lengkap, advisory lock, validasi `auth.uid()`, dan explicit `REVOKE PUBLIC`/`GRANT authenticated`. `SUPABASE_SECRET_KEY` hanya berada pada server admin client untuk Auth invitation dan tidak boleh masuk bundle browser, response, fixture, atau audit. Route invitation melakukan kompensasi `auth.admin.deleteUser` bila provisioning database gagal. UI sign-in, reset password, refresh-session, dan route guard penuh adalah scope P2-204.

## Proyeksi reader dan progres lokal P3-002

Reader memakai `PublicCourse`, `PublicLessonSummary` dan `PublicLesson`; proyeksi eksplisit tidak memuat `created_by`/`updated_by`. Daftar lesson tidak membawa body. Query parent Published dan `course_id`/slug membatasi relasi URL; sesi staff tidak diteruskan ke client anonim. Grants/RLS P3-001 tetap berlaku tanpa migration baru.

Key browser `rinegetan:bible-learning:v1` memuat `{version:1,courses:{[courseId]:{completedLessonIds,bookmarkedLessonIds,lastLessonId}}}`. Semua nilai materi adalah UUID; tidak ada judul, slug, body, profil atau credential. Data dibaca setelah mount, dinormalisasi dengan allowlist, serta tidak dikirim ke database/audit. Buka hanya memperbarui ID terakhir; selesai dan bookmark memerlukan tombol manual. Hitungan dan tautan selalu diiris dengan daftar publik terbaru. ID tersembunyi boleh tetap tersimpan tanpa membocorkan konten atau menambah progres yang terlihat.

Getter storage yang melempar, data rusak, versi salah, dan kuota tidak mematahkan reader. Kegagalan tulis menampilkan warning dan mempertahankan pilihan dalam memori untuk tindakan berikutnya pada halaman aktif. Muat ulang tanpa penyimpanan yang berhasil dapat kehilangan pilihan tersebut. Tidak ada sinkronisasi antar perangkat, cloud/member, salinan body atau schema database progres.
