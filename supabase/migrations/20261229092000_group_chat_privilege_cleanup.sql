-- Tighten helper execution and remove client TRUNCATE privileges that bypass RLS.
revoke all on function private.is_conversation_owner(uuid) from public, anon;
grant execute on function private.is_conversation_owner(uuid) to authenticated;

revoke truncate on table
  public.conversations,
  public.conversation_members,
  public.messages
from anon, authenticated;
