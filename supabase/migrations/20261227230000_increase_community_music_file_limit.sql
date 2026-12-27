-- Increase the per-track community music upload limit from 6 MiB to 15 MiB.
alter table public.music_tracks
  drop constraint if exists music_tracks_file_size_check;

alter table public.music_tracks
  add constraint music_tracks_file_size_check
  check (file_size between 1 and 15728640);

update storage.buckets
set file_size_limit = 15728640
where id = 'community-music';
