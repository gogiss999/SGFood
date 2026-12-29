-- Supabase migrations do not automatically grant table privileges to API roles.
-- RLS policies remain the row-level authorization boundary.
grant select, insert, delete on table public.pinned_messages to authenticated;
