-- SGFood security and integrity cleanup.
-- Safe to apply to the existing production schema: no user rows are deleted.

-- Keep private authorization helpers outside PostgREST's exposed public schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_conversation_member(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = target_conversation_id
      and user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_conversation_member(uuid) from public, anon, authenticated;
grant execute on function private.is_conversation_member(uuid) to authenticated;

drop policy if exists "Members read conversations" on public.conversations;
create policy "Members read conversations"
on public.conversations for select to authenticated
using (private.is_conversation_member(id));

drop policy if exists "Members read memberships" on public.conversation_members;
create policy "Members read memberships"
on public.conversation_members for select to authenticated
using (private.is_conversation_member(conversation_id));

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages"
on public.messages for select to authenticated
using (private.is_conversation_member(conversation_id));

-- The public helper is no longer needed: all RLS policies use the private helper.
drop function if exists public.is_conversation_member(uuid);

-- The direct-conversation RPC must remain exposed, but its definer context must
-- never inherit an attacker-controlled search_path.
create or replace function public.start_direct_conversation(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  a text;
  b text;
  pair_key text;
  cid uuid;
begin
  if me is null then raise exception 'Authentication required'; end if;
  if other_user_id is null or other_user_id = me then raise exception 'Choose another user'; end if;
  if not exists (select 1 from auth.users where id = other_user_id) then
    raise exception 'User not found';
  end if;

  a := least(me::text, other_user_id::text);
  b := greatest(me::text, other_user_id::text);
  pair_key := a || ':' || b;

  insert into public.conversations(direct_key, created_by)
  values (pair_key, me)
  on conflict (direct_key) do update set direct_key = excluded.direct_key
  returning id into cid;

  insert into public.conversation_members(conversation_id, user_id)
  values (cid, me), (cid, other_user_id)
  on conflict do nothing;

  return cid;
end;
$$;
revoke all on function public.start_direct_conversation(uuid) from public, anon;
grant execute on function public.start_direct_conversation(uuid) to authenticated;

-- Keep RLS auth lookups statement-scoped for better query plans.
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- An account-deletion orphan (owner_id IS NULL) is retained as community
-- content, not made deletable by every signed-in user.
drop policy if exists "Users delete own community music" on public.music_tracks;
create policy "Users delete own community music"
on public.music_tracks for delete to authenticated
using (owner_id = (select auth.uid()));

-- The app's enforced upload limit is 6 MiB; align database and Storage limits.
alter table public.music_tracks
  drop constraint if exists music_tracks_file_size_check;
alter table public.music_tracks
  add constraint music_tracks_file_size_check
  check (file_size between 1 and 6291456);

update storage.buckets
set file_size_limit = 6291456
where id = 'community-music';

-- Index foreign keys used by joins, ownership checks and cascades.
create index if not exists conversation_members_user_id_idx
  on public.conversation_members(user_id);
create index if not exists conversations_created_by_idx
  on public.conversations(created_by);
create index if not exists music_tracks_owner_id_idx
  on public.music_tracks(owner_id);
create index if not exists music_playback_track_id_idx
  on public.music_playback(track_id);
create index if not exists music_playback_updated_by_idx
  on public.music_playback(updated_by);
