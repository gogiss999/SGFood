-- Invite-only groups: group creation starts with the creator, and every other member must accept an invitation.
create table if not exists public.group_invitations (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint group_invitations_not_self check (invitee_id <> invited_by)
);

create unique index if not exists group_invitations_one_pending_per_user
  on public.group_invitations(conversation_id, invitee_id) where status = 'pending';
create index if not exists group_invitations_invitee_pending_idx
  on public.group_invitations(invitee_id, created_at desc) where status = 'pending';

alter table public.group_invitations enable row level security;
grant select, insert, update on public.group_invitations to authenticated;

drop policy if exists "Users read their group invitations" on public.group_invitations;
create policy "Users read their group invitations"
  on public.group_invitations for select to authenticated
  using (invitee_id = (select auth.uid()) or private.is_conversation_owner(conversation_id));

drop policy if exists "Group owners send invitations" on public.group_invitations;
create policy "Group owners send invitations"
  on public.group_invitations for insert to authenticated
  with check (
    invited_by = (select auth.uid())
    and status = 'pending'
    and private.is_conversation_owner(conversation_id)
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.conversation_type = 'group'
    )
    and not exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = conversation_id and cm.user_id = invitee_id
    )
  );

drop policy if exists "Invitees respond to their invitations" on public.group_invitations;
create policy "Invitees respond to their invitations"
  on public.group_invitations for update to authenticated
  using (invitee_id = (select auth.uid()) and status = 'pending')
  with check (
    invitee_id = (select auth.uid())
    and status in ('accepted','declined')
    and responded_at is not null
  );

drop policy if exists "Invitees can read invited groups" on public.conversations;
create policy "Invitees can read invited groups"
  on public.conversations for select to authenticated
  using (
    exists (
      select 1 from public.group_invitations gi
      where gi.conversation_id = id
        and gi.invitee_id = (select auth.uid())
        and gi.status = 'pending'
    )
  );

-- Owners cannot bypass the invitation workflow by inserting memberships directly.
-- The creator is added by the private trigger; invited users join only after acceptance.
drop policy if exists "Group owners add members" on public.conversation_members;

drop policy if exists "Invited users join groups" on public.conversation_members;
create policy "Invited users join groups"
  on public.conversation_members for insert to authenticated
  with check (
    role = 'member'
    and user_id = (select auth.uid())
    and exists (
      select 1 from public.group_invitations gi
      where gi.conversation_id = conversation_id
        and gi.invitee_id = (select auth.uid())
        and gi.status = 'accepted'
    )
  );

create or replace function public.accept_group_invitation(p_invitation_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_conversation_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;

  update public.group_invitations gi
    set status = 'accepted', responded_at = now()
    where gi.id = p_invitation_id
      and gi.invitee_id = v_uid
      and gi.status = 'pending'
    returning gi.conversation_id into v_conversation_id;

  if v_conversation_id is null then
    raise exception 'Invitation not found or already answered';
  end if;

  insert into public.conversation_members(conversation_id, user_id, role)
  values (v_conversation_id, v_uid, 'member');

  return v_conversation_id;
end;
$function$;

revoke all on function public.accept_group_invitation(uuid) from public, anon;
grant execute on function public.accept_group_invitation(uuid) to authenticated;

-- The current creator-only group RPC keeps its signature for compatibility with the deployed client.
-- It now rejects preselected members; members must be invited after the group exists.
create or replace function public.create_group_conversation(
  p_title text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_title text := nullif(btrim(p_title), '');
  v_group_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if v_title is null or char_length(v_title) > 64 then
    raise exception 'Group title must contain 1–64 characters';
  end if;
  if coalesce(cardinality(p_member_ids), 0) > 0 then
    raise exception 'Create the group first, then invite participants';
  end if;

  insert into public.conversations(direct_key, created_by, conversation_type, title)
  values ('group:' || gen_random_uuid()::text, v_uid, 'group', v_title)
  returning id into v_group_id;

  -- private.create_group_owner_membership trigger adds the creator as owner.
  return v_group_id;
end;
$function$;

revoke all on function public.create_group_conversation(text, uuid[]) from public, anon;
grant execute on function public.create_group_conversation(text, uuid[]) to authenticated;

do $publication$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'group_invitations'
  ) then
    alter publication supabase_realtime add table public.group_invitations;
  end if;
end;
$publication$;
