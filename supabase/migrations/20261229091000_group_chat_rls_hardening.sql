-- Keep group membership operations behind RLS instead of exposed SECURITY DEFINER RPC endpoints.
-- Enforce group titles at the database boundary as well as in the UI.
do $migration$
begin
  if not exists (select 1 from pg_constraint where conname = 'conversations_title_length_check' and conrelid = 'public.conversations'::regclass) then
    alter table public.conversations
      add constraint conversations_title_length_check
      check (title is null or char_length(title) between 1 and 64);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'group_conversations_require_title' and conrelid = 'public.conversations'::regclass) then
    alter table public.conversations
      add constraint group_conversations_require_title
      check (conversation_type <> 'group' or title is not null);
  end if;
end;
$migration$;

create or replace function private.is_conversation_owner(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = target_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role = 'owner'
  );
$function$;

grant usage on schema private to authenticated;
grant execute on function private.is_conversation_owner(uuid) to authenticated;

create or replace function private.create_group_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.conversation_type = 'group' then
    insert into public.conversation_members(conversation_id, user_id, role)
    values (new.id, new.created_by, 'owner');
  end if;
  return new;
end;
$function$;

create or replace function private.enforce_group_member_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_type text;
  v_count integer;
begin
  select c.conversation_type into v_type
    from public.conversations c where c.id = new.conversation_id;
  if v_type = 'group' then
    select count(*) into v_count
      from public.conversation_members cm
      where cm.conversation_id = new.conversation_id;
    if v_count >= 100 then
      raise exception 'A group can contain at most 100 members';
    end if;
  end if;
  return new;
end;
$function$;

create or replace function private.transfer_group_owner_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_type text;
  v_next_owner uuid;
begin
  if old.role <> 'owner' then return old; end if;

  select c.conversation_type into v_type
    from public.conversations c where c.id = old.conversation_id;
  if v_type <> 'group' then return old; end if;

  select cm.user_id into v_next_owner
    from public.conversation_members cm
    where cm.conversation_id = old.conversation_id
      and cm.user_id <> old.user_id
    order by cm.joined_at, cm.user_id
    limit 1;

  if v_next_owner is null then
    raise exception 'The last group member cannot leave';
  end if;

  update public.conversation_members
    set role = 'owner'
    where conversation_id = old.conversation_id
      and user_id = v_next_owner;
  return old;
end;
$function$;

drop trigger if exists create_group_owner_membership on public.conversations;
create trigger create_group_owner_membership
  after insert on public.conversations
  for each row
  when (new.conversation_type = 'group')
  execute function private.create_group_owner_membership();

drop trigger if exists enforce_group_member_limit on public.conversation_members;
create trigger enforce_group_member_limit
  before insert on public.conversation_members
  for each row
  execute function private.enforce_group_member_limit();

drop trigger if exists transfer_group_owner_before_delete on public.conversation_members;
create trigger transfer_group_owner_before_delete
  before delete on public.conversation_members
  for each row
  execute function private.transfer_group_owner_before_delete();

drop policy if exists "Users create group conversations" on public.conversations;
create policy "Users create group conversations"
  on public.conversations for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and conversation_type = 'group'
    and direct_key like 'group:%'
  );

drop policy if exists "Group owners update group details" on public.conversations;
create policy "Group owners update group details"
  on public.conversations for update to authenticated
  using (private.is_conversation_owner(id))
  with check (private.is_conversation_owner(id));

drop policy if exists "Group owners add members" on public.conversation_members;
create policy "Group owners add members"
  on public.conversation_members for insert to authenticated
  with check (
    role = 'member'
    and private.is_conversation_owner(conversation_id)
  );

drop policy if exists "Members leave or owners remove members" on public.conversation_members;
create policy "Members leave or owners remove members"
  on public.conversation_members for delete to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_conversation_owner(conversation_id)
  );

grant insert on public.conversations to authenticated;
grant update (title, avatar_url) on public.conversations to authenticated;
grant insert, delete on public.conversation_members to authenticated;

revoke all on function private.create_group_owner_membership() from public, anon, authenticated;
revoke all on function private.enforce_group_member_limit() from public, anon, authenticated;
revoke all on function private.transfer_group_owner_before_delete() from public, anon, authenticated;

drop function if exists public.create_group_conversation(text, uuid[]);
drop function if exists public.add_group_members(uuid, uuid[]);
drop function if exists public.remove_group_member(uuid, uuid);
drop function if exists public.update_group_title(uuid, text);
