# Pelayan Jemaat di halaman Tentang — rancangan

Tanggal: 1 Desember 2026. Status: menunggu persetujuan pemilik.

## Permintaan pemilik

Menambahkan struktur pelayan jemaat (ketua jemaat, sekretaris, bendahara, majelis, departemen, diakon, diakones) ke bagian Tentang situs, dengan foto per orang seperti halaman Pimpinan dan Dosen UNKLAB, dan susunan menu Tentang bertingkat seperti contoh UNKLAB. Daftar periode 2027 sudah ada; foto menyusul.

## Keputusan pemilik (1 Desember 2026)

1. **Cara kelola:** menu baru di Portal Staff, dengan Impor dari teks tempel. Bukan JSON dan bukan kode sumber.
2. **Halaman publik:** satu halaman per kelompok (bukan satu halaman panjang), dengan submenu bertingkat di menu Tentang.
3. **Foto:** kartu tanpa foto menampilkan lingkaran inisial. Foto memakai sistem media yang ada, lengkap dengan catatan izin (consent) per foto.

## Batasan

- **Nama jemaat nyata tidak boleh masuk repo:** kode, seed, fixture, test, dan screenshot memakai nama fiktif. Data asli hanya masuk lewat Portal Staff ke database production oleh Admin.
- Halaman publik hanya menampilkan nama, gelar sapaan, jabatan, dan foto. Tidak ada kontak.
- Foto tampil di publik hanya bila asetnya Terbit, izinnya `granted`, dan tidak disembunyikan.
- Mobile wajib bagus. Design system navy/amber dipertahankan. `AdventistSymbol` tidak diubah.
- Migration hanya lewat repo, dan pgTAP wajib untuk setiap perubahan skema.

## Pendekatan yang dipertimbangkan

| | Isi | Hasil |
| --- | --- | --- |
| A. CMS di Portal Staff + impor teks | Tabel orang dan penugasan, form edit, impor tempel dengan pratinjau | **Dipilih.** Staf mengelola sendiri. Foto sekali unggah dipakai di semua penugasan orang itu. |
| B. Hanya impor JSON | Tanpa form per orang | Ditolak: perubahan kecil harus impor ulang. |
| C. Di kode sumber | Daftar di `data/content` | Ditolak: nama nyata di repo dan setiap perubahan butuh deploy. |

## Model data

Dua tabel supaya satu orang yang menjabat di banyak tempat (majelis, diakon, dan departemen) hanya memiliki satu foto.

`church_people`
- `id`, `full_name` (1–120, trim), `honorific` (opsional, misalnya Sdr., Ztr., Kel., MG., Pdt.), `photo_asset_id` (opsional, mengacu ke `media_assets`), `created_at`, `updated_at`.
- Nama dinormalkan (huruf kecil, spasi tunggal, tanpa gelar sapaan) untuk mencegah duplikat: ada indeks unik pada nama ternormalisasi.

`church_assignments`
- `id`, `term_year` (2000–2100), `person_id` (mengacu ke `church_people`), `category` (`pendeta` | `pimpinan` | `majelis` | `departemen` | `diakon` | `diakones`; `pendeta` ditambahkan oleh migration `p6_011`), `unit` (teks; misalnya "Ketua Jemaat" atau "Pria Advent"; kosong untuk majelis, diakon, dan diakones), `role` (misalnya Pemimpin, Wakil, Sekretaris, Anggota, Ex Officio), `position` (urutan tampil), `status` (`draft` | `published` | `archived`), `created_at`, `updated_at`.
- Unik per (`term_year`, `person_id`, `category`, `unit`, `role`).

Keamanan:
- RLS: `anon` hanya membaca penugasan Terbit beserta orangnya; Editor dan Admin aktif boleh tambah dan ubah; hapus hanya Admin, lewat `delete_content_with_reason` (diperluas dengan kedua tabel, termasuk alasan).
- Audit lewat trigger DB, dengan pola yang sama seperti `worship_services`. `authenticated` tidak insert langsung ke `audit_logs`.
- Fungsi CHECK diberi `execute` untuk `authenticated` dan `service_role`.
- Foto: query publik hanya mengikutkan `photo_asset_id` bila aset Terbit, `consent_status = 'granted'`, dan `hidden_at is null`; selain itu kartu memakai inisial.

## Portal Staff: menu "Pelayan Jemaat" (kelompok Konten)

- Filter periode (tahun) dan kategori, serta pencarian nama.
- Daftar terkelompok per kategori dan unit, dengan status (Draft, Terbit, Arsip) dan tombol terbitkan per baris atau per periode.
- Form orang dan penugasan: nama, gelar sapaan, kategori, unit, jabatan, urutan, dan foto (memilih dari media yang sudah memiliki izin, atau tautan ke Media & Galeri untuk mengunggah dan mencatat izin baru).
- **Impor dari teks tempel:** Admin menempel teks daftar (format WhatsApp), memilih periode, dan sistem menampilkan pratinjau (kelompok, unit, jabatan, dan nama yang dikenali, beserta baris yang tidak dikenali dan nama yang sudah ada). Simpan hanya setelah pratinjau disetujui; semua baris masuk sebagai Draft.

### Aturan pengurai teks

- Baris berformat `*Judul*` atau `*Judul :*` membuka bagian baru. Judul dipetakan:
  - "Ketua/Sekretaris/Bendahara Jemaat" ke `pimpinan` dengan `unit` = jabatan itu;
  - "Anggota Majelis Jemaat" ke `majelis`;
  - "Diakon" dan "Diakones" ke kategori masing-masing;
  - "Dept. …" dan "Departemen …" ke `departemen` dengan `unit` = nama departemen; "Ketua Pembangunan", "Sponsor", dan "Kostor" juga sebagai `departemen`.
- Baris `_Pem. Diakon : Nama_` menetapkan pemimpin bagian; baris `_Pdt. Nama (Ex Officio)_` menetapkan peran Ex Officio.
- Baris orang diawali `-`, `*`, atau `1.`. Akhiran `_(Wakil)_`, `_(Sekretaris)_` menjadi peran; tanpa akhiran, peran pertama pada bagian departemen adalah Pemimpin dan sisanya Anggota (atau Anggota untuk majelis, diakon, dan diakones).
- Awalan gelar sapaan dikenali dan dipisahkan dari nama. Nama yang sama (setelah dinormalkan) memakai satu `church_people`.
- Baris yang tidak dikenali ditampilkan di pratinjau dan tidak disimpan.
- Pengurai berupa fungsi murni dan diuji dengan teks fiktif.

## Situs publik

Menu Tentang menjadi: Tentang Kami, **Pelayan Jemaat** (dengan submenu), Pelayanan, Kontak.

Submenu Pelayan Jemaat (satu halaman per kelompok, di bawah `/tentang-kami/pelayan-jemaat/…`):
- `pendeta`: pendeta yang melayani jemaat (ditambahkan 1 Desember 2026; pemilik menyebut ada dua pendeta).
- `pimpinan-jemaat`: Ketua Jemaat, Sekretaris, Bendahara.
- `majelis-jemaat`: Pendeta ex officio dan anggota majelis.
- `departemen`: dikelompokkan per departemen.
- `diakon` dan `diakones`: pemimpin di atas, lalu anggota.

Tampilan:
- `PageHero` navy seperti halaman lain, dengan eyebrow "Pelayan Jemaat · Periode 2027". Periode yang tampil adalah periode terbit terbaru.
- Kartu portret dengan foto (rasio 4:5, dipotong terpusat) atau lingkaran inisial navy/amber, serta nama dan jabatan. Peran Pemimpin ditampilkan lebih besar di baris pertama. Grid 2 kolom di HP, 3 kolom di tablet, 4 kolom di desktop.
- Navigasi antar kelompok (chip) di atas daftar.
- Desktop: flyout bertingkat seperti contoh UNKLAB. HP: akordeon di dalam menu.
- Bila belum ada data Terbit untuk periode itu, halaman menampilkan pesan netral, bukan halaman kosong.
- `sitemap.xml` memuat kelima halaman. Metadata dan canonical mengikuti pola halaman publik lain.

## Pembagian PR

1. **PR A: data dan Portal Staff.** Migration (dua tabel, RLS, audit, perluasan `delete_content_with_reason`), pgTAP, pengurai teks dengan test, menu Portal Staff dengan impor.
2. **PR B: situs publik.** Query publik, lima halaman, submenu bertingkat di navigasi, sitemap, test dan Playwright.

PR B bergantung pada PR A. Migration baru diterapkan ke production sesuai runbook (backup, dry-run, push) dengan konfirmasi pemilik.

## Di luar lingkup

- Isi halaman Tentang Kami (identitas, nilai) tetap di kode. Bagian itu bisa dibuat dapat diatur Admin kemudian bila diminta.
- Halaman Sejarah, Visi dan Misi, dan sambutan tidak dibuat karena belum ada isinya; tidak ada konten gereja yang dikarang.
- Arsip periode lama dan pemilih tahun di situs publik (YAGNI sampai periode kedua ada).
- Penegakan izin tampil nama orang (hanya foto yang punya catatan izin). Pemilik perlu memastikan setiap orang setuju namanya tampil di situs.

## Pertanyaan untuk pemilik

1. Gelar sapaan (Sdr., Ztr., Kel., MG., Pdt.) tampil di kartu publik atau cukup nama saja?
2. "Ketua Jemaat" berisi empat nama. Apakah keempatnya ditampilkan setara sebagai tim, atau ada urutan jabatan di antara mereka?
