-- Group conversations for SGFood. Existing direct chats keep their IDs and membership.
alter table public.conversations
  add column if not exists conversation_type text not null default 'direct'
    check (conversation_type in ('direct','group')),
  add column if not exists title text,
  add column if not exists avatar_url text;

alter table public.conversation_members
  add column if not exists role text not null default 'member'
    check (role in ('owner','member'));

create index if not exists conversation_members_user_conversation_idx
  on public.conversation_members(user_id, conversation_id);

create or replace function public.create_group_conversation(
  p_title text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_title text := nullif(btrim(p_title), '');
  v_members uuid[];
  v_id uuid;
  v_count integer;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if v_title is null or char_length(v_title) > 64 then
    raise exception 'Group title must contain 1–64 characters';
  end if;
  if coalesce(cardinality(p_member_ids), 0) > 99 then
    raise exception 'A group can contain at most 100 members';
  end if;

  select coalesce(array_agg(distinct member_id), '{}'::uuid[])
    into v_members
    from unnest(coalesce(p_member_ids, '{}'::uuid[])) as u(member_id)
    where member_id is not null and member_id <> v_uid;

  if cardinality(v_members) < 1 then
    raise exception 'Choose at least one other participant';
  end if;

  select count(*) into v_count
    from public.profiles p
    where p.id = any(v_members);
  if v_count <> cardinality(v_members) then
    raise exception 'One or more users could not be found';
  end if;

  insert into public.conversations(direct_key, created_by, conversation_type, title)
  values ('group:' || gen_random_uuid()::text, v_uid, 'group', v_title)
  returning id into v_id;

  insert into public.conversation_members(conversation_id, user_id, role)
  values (v_id, v_uid, 'owner');

  insert into public.conversation_members(conversation_id, user_id, role)
  select v_id, member_id, 'member'
    from unnest(v_members) as u(member_id)
  on conflict (conversation_id, user_id) do nothing;

  return v_id;
end;
$function$;

create or replace function public.add_group_members(
  p_conversation_id uuid,
  p_member_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_members uuid[];
  v_count integer;
  v_added integer;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if coalesce(cardinality(p_member_ids), 0) < 1 or cardinality(p_member_ids) > 99 then
    raise exception 'Choose between 1 and 99 users';
  end if;
  if not exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id and c.conversation_type = 'group'
  ) then raise exception 'Group not found'; end if;
  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = v_uid and cm.role = 'owner'
  ) then raise exception 'Only the group owner can add members'; end if;

  select coalesce(array_agg(distinct member_id), '{}'::uuid[])
    into v_members
    from unnest(p_member_ids) as u(member_id)
    where member_id is not null and member_id <> v_uid;
  if cardinality(v_members) < 1 then raise exception 'Choose another user'; end if;

  select count(*) into v_count
    from public.profiles p where p.id = any(v_members);
  if v_count <> cardinality(v_members) then
    raise exception 'One or more users could not be found';
  end if;
  select count(*) into v_count
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id;
  if v_count + (select count(*) from unnest(v_members) as u(member_id)
                where not exists (select 1 from public.conversation_members cm
                                  where cm.conversation_id = p_conversation_id and cm.user_id = u.member_id)) > 100 then
    raise exception 'A group can contain at most 100 members';
  end if;

  insert into public.conversation_members(conversation_id, user_id, role)
  select p_conversation_id, member_id, 'member'
    from unnest(v_members) as u(member_id)
  on conflict (conversation_id, user_id) do nothing;
  get diagnostics v_added = row_count;
  return v_added;
end;
$function$;

create or replace function public.remove_group_member(
  p_conversation_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_target_role text;
  v_actor_role text;
  v_next_owner uuid;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select role into v_actor_role
    from public.conversation_members
    where conversation_id = p_conversation_id and user_id = v_uid;
  if v_actor_role is null then raise exception 'You are not a group member'; end if;
  if not exists (
    select 1 from public.conversations
    where id = p_conversation_id and conversation_type = 'group'
  ) then raise exception 'Group not found'; end if;

  select role into v_target_role
    from public.conversation_members
    where conversation_id = p_conversation_id and user_id = p_user_id;
  if v_target_role is null then return false; end if;
  if v_uid <> p_user_id and v_actor_role <> 'owner' then
    raise exception 'Only the owner can remove other members';
  end if;
  if v_target_role = 'owner' and v_uid <> p_user_id then
    raise exception 'The owner cannot be removed';
  end if;

  if v_target_role = 'owner' then
    select user_id into v_next_owner
      from public.conversation_members
      where conversation_id = p_conversation_id and user_id <> v_uid
      order by joined_at, user_id limit 1;
    if v_next_owner is null then
      raise exception 'The last group member cannot leave';
    end if;
    update public.conversation_members
      set role = 'owner'
      where conversation_id = p_conversation_id and user_id = v_next_owner;
  end if;

  delete from public.conversation_members
    where conversation_id = p_conversation_id and user_id = p_user_id;
  return true;
end;
$function$;

create or replace function public.update_group_title(
  p_conversation_id uuid,
  p_title text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_title text := nullif(btrim(p_title), '');
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if v_title is null or char_length(v_title) > 64 then
    raise exception 'Group title must contain 1–64 characters';
  end if;
  update public.conversations c
    set title = v_title
    where c.id = p_conversation_id
      and c.conversation_type = 'group'
      and exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = c.id
          and cm.user_id = v_uid and cm.role = 'owner'
      );
  if not found then raise exception 'Group not found or permission denied'; end if;
  return true;
end;
$function$;

revoke all on function public.create_group_conversation(text, uuid[]) from public, anon;
revoke all on function public.add_group_members(uuid, uuid[]) from public, anon;
revoke all on function public.remove_group_member(uuid, uuid) from public, anon;
revoke all on function public.update_group_title(uuid, text) from public, anon;
grant execute on function public.create_group_conversation(text, uuid[]) to authenticated;
grant execute on function public.add_group_members(uuid, uuid[]) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.update_group_title(uuid, text) to authenticated;

alter publication supabase_realtime add table public.conversations;
alter publication supabase_realtime add table public.conversation_members;
