-- P6-016: Banner & Halaman covers every photo on the public site.
-- New slots: the "Sabtu ini" visit photo and the three home cards (Kunjungi Gereja, Permohonan Doa, Pelajari Alkitab).
-- Removed: home_welcome, which no public page shows any more. Its photo stays in Media; only the slot assignment goes.

delete from public.site_section_media where section_key = 'home_welcome';

alter table public.site_section_media drop constraint site_section_media_section_key_check;
alter table public.site_section_media add constraint site_section_media_section_key_check
  check (section_key in (
    'home_hero',
    'home_visit',
    'home_card_visit',
    'home_card_prayer',
    'home_card_study',
    'sekolah_sabat',
    'tentang_kami'
  ));
