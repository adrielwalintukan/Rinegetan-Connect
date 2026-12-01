-- Migration: 20261206000000_p6_012_media_category_pelayan.sql
-- Portraits of church servants are uploaded from the Pelayan Jemaat form. They get their own media category so the
-- public gallery and home page (which list every published, consented asset) can leave them out.
alter type public.media_category add value if not exists 'pelayan';
