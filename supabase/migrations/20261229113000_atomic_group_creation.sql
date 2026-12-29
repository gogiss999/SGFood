-- Create a group and its initial memberships atomically under the caller's RLS permissions.
-- The existing create_group_owner_membership trigger inserts the owner row.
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
  v_members uuid[];
  v_group_id uuid;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if v_title is null or char_length(v_title) > 64 then
    raise exception 'Название группы должно содержать от 1 до 64 символов';
  end if;
  if coalesce(cardinality(p_member_ids), 0) > 99 then
    raise exception 'В группе может быть не более 100 участников';
  end if;

  select coalesce(array_agg(distinct member_id), '{}'::uuid[])
    into v_members
    from unnest(coalesce(p_member_ids, '{}'::uuid[])) as u(member_id)
    where member_id is not null and member_id <> v_uid;

  if cardinality(v_members) < 1 then
    raise exception 'Добавь хотя бы одного участника';
  end if;

  select count(*) into v_count
    from public.profiles p
    where p.id = any(v_members);
  if v_count <> cardinality(v_members) then
    raise exception 'Один или несколько пользователей не найдены';
  end if;

  insert into public.conversations(direct_key, created_by, conversation_type, title)
  values ('group:' || gen_random_uuid()::text, v_uid, 'group', v_title)
  returning id into v_group_id;

  insert into public.conversation_members(conversation_id, user_id, role)
  select v_group_id, member_id, 'member'
    from unnest(v_members) as u(member_id);

  return v_group_id;
end;
$function$;

revoke all on function public.create_group_conversation(text, uuid[]) from public, anon;
grant execute on function public.create_group_conversation(text, uuid[]) to authenticated;
