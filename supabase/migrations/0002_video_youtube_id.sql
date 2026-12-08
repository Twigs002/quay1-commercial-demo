-- Quay 1 Commercial: add the branded walkthrough video ID to buildings and units.
-- INERT: this migration is authored, not applied. Pagan applies it to the
-- Supabase project herself. No migration is run against a live project from here.
--
-- Stores the canonical 11 character YouTube ID only (see lib/video/youtube.ts).
-- A broker pastes a bare ID or a full YouTube link and the tool normalises it
-- to the ID before saving. Nothing calls the YouTube API.

alter table buildings add column if not exists youtube_video_id text;
alter table units add column if not exists youtube_video_id text;

-- The authenticated-staff RLS policies created in 0001_init.sql are table wide
-- (for all to authenticated), so they already cover these new columns. No
-- policy change is needed here.
