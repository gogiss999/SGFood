-- SGFood private direct messaging schema. Run once in Supabase SQL Editor.
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null,
 display_name text not null default '',
 created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower_uidx on public.profiles (lower(username));
create table if not exists public.conversations (
 id uuid primary key default gen_random_uuid(),
 direct_key text unique not null,
 created_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 joined_at timestamptz not null default now(),
 primary key (conversation_id,user_id)
);
create table if not exists public.messages (
 id bigint generated always as identity primary key,
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null check (char_length(body) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id,created_at);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
declare desired text;
begin
 desired := lower(coalesce(new.raw_user_meta_data->>'username',''));
 if desired !~ '^[a-z0-9_]{3,20}$' or exists(select 1 from public.profiles where lower(username)=desired) then
  desired := 'user_' || replace(substr(new.id::text,1,8),'-','');
 end if;
 insert into public.profiles(id,username,display_name) values(new.id,desired,desired)
 on conflict (id) do nothing;
 return new;
end;
$$;
drop trigger if exists on_auth_user_created_sgfood on auth.users;
create trigger on_auth_user_created_sgfood after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.start_direct_conversation(other_user_id uuid)
returns uuid language plpgsql security definer set search_path=public
as $$
declare me uuid := auth.uid(); a text; b text; pair_key text; cid uuid;
begin
 if me is null then raise exception 'Authentication required'; end if;
 if other_user_id is null or other_user_id=me then raise exception 'Choose another user'; end if;
 if not exists(select 1 from auth.users where id=other_user_id) then raise exception 'User not found'; end if;
 a := least(me::text,other_user_id::text); b := greatest(me::text,other_user_id::text);
 pair_key := a || ':' || b;
 insert into public.conversations(direct_key,created_by) values(pair_key,me)
 on conflict(direct_key) do update set direct_key=excluded.direct_key
 returning id into cid;
 insert into public.conversation_members(conversation_id,user_id) values(cid,me),(cid,other_user_id)
 on conflict do nothing;
 return cid;
end;
$$;
revoke all on function public.start_direct_conversation(uuid) from public;
grant execute on function public.start_direct_conversation(uuid) to authenticated;

create or replace function public.is_conversation_member(target_conversation_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$
 select exists(select 1 from public.conversation_members where conversation_id=target_conversation_id and user_id=auth.uid());
$$;
revoke all on function public.is_conversation_member(uuid) from public;
grant execute on function public.is_conversation_member(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Authenticated users can search profiles" on public.profiles;
create policy "Authenticated users can search profiles" on public.profiles for select to authenticated using (true);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());

drop policy if exists "Members read conversations" on public.conversations;
create policy "Members read conversations" on public.conversations for select to authenticated using (
 public.is_conversation_member(id)
);
drop policy if exists "Members read memberships" on public.conversation_members;
create policy "Members read memberships" on public.conversation_members for select to authenticated using (
 public.is_conversation_member(conversation_id)
);
drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages" on public.messages for select to authenticated using (
 public.is_conversation_member(conversation_id)
);
drop policy if exists "Members send own messages" on public.messages;
create policy "Members send own messages" on public.messages for insert to authenticated with check (
 sender_id=auth.uid() and exists(select 1 from public.conversation_members cm where cm.conversation_id=conversation_id and cm.user_id=auth.uid())
);

-- Realtime will be enabled separately from the Supabase dashboard.


-- Explicit API privileges required in addition to RLS policies.
-- Safe to run repeatedly; does not expose private conversations to anonymous users.
grant usage on schema public to authenticated;
grant select, update on table public.profiles to authenticated;
grant select on table public.conversations to authenticated;
grant select on table public.conversation_members to authenticated;
grant select, insert on table public.messages to authenticated;
grant usage, select on sequence public.messages_id_seq to authenticated;
