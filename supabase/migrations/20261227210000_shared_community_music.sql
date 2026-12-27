-- Shared community music player for SGFood.
create table if not exists public.music_tracks (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(title) between 1 and 120),
 storage_path text not null unique,
 file_size integer not null check (file_size between 1 and 6291456),
 mime_type text not null check (mime_type in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-wav')),
 owner_id uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);

create index if not exists music_tracks_created_at_idx on public.music_tracks(created_at,id);

create table if not exists public.music_playback (
 id smallint primary key default 1 check (id=1),
 track_id uuid references public.music_tracks(id) on delete set null,
 position_ms bigint not null default 0 check (position_ms>=0),
 is_playing boolean not null default false,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null
);

insert into public.music_playback(id,track_id,position_ms,is_playing)
values(1,null,0,false) on conflict(id) do nothing;

alter table public.music_tracks enable row level security;
alter table public.music_playback enable row level security;

drop policy if exists "Authenticated users read community music" on public.music_tracks;
create policy "Authenticated users read community music"
on public.music_tracks for select to authenticated using (true);

drop policy if exists "Users upload own community music" on public.music_tracks;
create policy "Users upload own community music"
on public.music_tracks for insert to authenticated
with check (
 owner_id=(select auth.uid())
 and (storage.foldername(storage_path))[1]=(select auth.uid())::text
);

drop policy if exists "Users delete own community music" on public.music_tracks;
create policy "Users delete own community music"
on public.music_tracks for delete to authenticated
using (owner_id=(select auth.uid()) or owner_id is null);

drop policy if exists "Authenticated users read community playback" on public.music_playback;
create policy "Authenticated users read community playback"
on public.music_playback for select to authenticated using (true);

drop policy if exists "Authenticated users control community playback" on public.music_playback;
create policy "Authenticated users control community playback"
on public.music_playback for update to authenticated
using (true) with check (true);

grant usage on schema public to authenticated;
grant select,insert,delete on public.music_tracks to authenticated;
grant select,update on public.music_playback to authenticated;

create or replace function public.enforce_sgfood_music_quota()
returns trigger
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
 used_bytes bigint;
 object_size bigint;
 object_mime text;
begin
 if new.owner_id is distinct from (select auth.uid()) then
  raise exception using errcode='42501',message='MUSIC_UPLOAD_OWNER_MISMATCH';
 end if;

 select nullif(o.metadata->>'size','')::bigint,o.metadata->>'mimetype'
 into object_size,object_mime
 from storage.objects o
 where o.bucket_id='community-music'
  and o.name=new.storage_path
  and (o.owner=(select auth.uid()) or o.owner_id=(select auth.uid())::text);

 if not found then
  raise exception using errcode='42501',message='MUSIC_FILE_NOT_OWNED';
 end if;
 if object_size is null or object_size<>new.file_size or object_mime is distinct from new.mime_type then
  raise exception using errcode='22023',message='MUSIC_FILE_METADATA_MISMATCH';
 end if;

 perform pg_advisory_xact_lock(792031);
 select coalesce(sum(file_size),0) into used_bytes from public.music_tracks;
 if used_bytes + new.file_size > 157286400 then
  raise exception using errcode='P0001',message='MUSIC_STORAGE_LIMIT';
 end if;
 return new;
end;
$$;
revoke all on function public.enforce_sgfood_music_quota() from public,anon,authenticated;

drop trigger if exists enforce_sgfood_music_quota_before_insert on public.music_tracks;
create trigger enforce_sgfood_music_quota_before_insert
before insert on public.music_tracks
for each row execute function public.enforce_sgfood_music_quota();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('community-music','community-music',false,6291456,array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-wav'])
on conflict(id) do update set
 public=false,
 file_size_limit=6291456,
 allowed_mime_types=array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-wav'];

drop policy if exists "Authenticated users read community music files" on storage.objects;
create policy "Authenticated users read community music files"
on storage.objects for select to authenticated
using (bucket_id='community-music');

drop policy if exists "Users upload own community music files" on storage.objects;
create policy "Users upload own community music files"
on storage.objects for insert to authenticated
with check (
 bucket_id='community-music'
 and (storage.foldername(name))[1]=(select auth.uid())::text
);

drop policy if exists "Users delete own community music files" on storage.objects;
create policy "Users delete own community music files"
on storage.objects for delete to authenticated
using (
 bucket_id='community-music'
 and (storage.foldername(name))[1]=(select auth.uid())::text
);

do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='music_tracks') then
  alter publication supabase_realtime add table public.music_tracks;
 end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='music_playback') then
  alter publication supabase_realtime add table public.music_playback;
 end if;
end $$;
