alter table public.messages
  add column if not exists reply_to bigint references public.messages(id) on delete set null;

create unique index if not exists messages_id_conversation_id_uidx
  on public.messages (id, conversation_id);

create table if not exists public.pinned_messages (
  message_id bigint primary key references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  pinned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint pinned_messages_same_conversation_fk
    foreign key (message_id, conversation_id)
    references public.messages(id, conversation_id)
    on delete cascade
);

create index if not exists pinned_messages_conversation_created_idx
  on public.pinned_messages (conversation_id, created_at desc);

alter table public.pinned_messages enable row level security;

drop policy if exists "Members read pinned messages" on public.pinned_messages;
create policy "Members read pinned messages"
  on public.pinned_messages for select to authenticated
  using (private.is_conversation_member(conversation_id));

drop policy if exists "Members pin messages" on public.pinned_messages;
create policy "Members pin messages"
  on public.pinned_messages for insert to authenticated
  with check (
    private.is_conversation_member(conversation_id)
    and (
      private.is_conversation_owner(conversation_id)
      or exists (
        select 1 from public.conversations c
        where c.id = conversation_id and c.conversation_type = 'direct'
      )
    )
    and pinned_by = (select auth.uid())
  );

drop policy if exists "Members unpin messages" on public.pinned_messages;
create policy "Members unpin messages"
  on public.pinned_messages for delete to authenticated
  using (
    private.is_conversation_member(conversation_id)
    and (
      private.is_conversation_owner(conversation_id)
      or exists (
        select 1 from public.conversations c
        where c.id = conversation_id and c.conversation_type = 'direct'
      )
    )
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'pinned_messages'
  ) then
    alter publication supabase_realtime add table public.pinned_messages;
  end if;
end $$;
