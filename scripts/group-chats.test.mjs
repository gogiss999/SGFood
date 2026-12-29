import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const chat = await readFile(new URL('../src/Chat.jsx', import.meta.url), 'utf8')
const schema = await readFile(new URL('../supabase/migrations/20261229090000_group_conversations.sql', import.meta.url), 'utf8')
const security = await readFile(new URL('../supabase/migrations/20261229091000_group_chat_rls_hardening.sql', import.meta.url), 'utf8')
const privileges = await readFile(new URL('../supabase/migrations/20261229092000_group_chat_privilege_cleanup.sql', import.meta.url), 'utf8')
const compact = security.replace(/\s+/g, ' ')

test('group conversations use the existing shared conversation and message tables', () => {
  assert.match(schema, /conversation_type text not null default 'direct'/i)
  assert.match(chat, /supabase\.rpc\('create_group_conversation'/)
  assert.match(chat, /from\('messages'\)\.insert/)
})

test('new group members are automatically given a membership row by a database trigger', () => {
  assert.match(security, /create_group_owner_membership/i)
  assert.match(security, /after insert on public\.conversations/i)
  assert.match(security, /values \(new\.id, new\.created_by, 'owner'\)/i)
})

test('only group owners can add members and update group details', () => {
  assert.ok(compact.includes('create policy "Group owners add members"'))
  assert.ok(compact.includes("role = 'member' and private.is_conversation_owner(conversation_id)"))
  assert.ok(compact.includes('create policy "Group owners update group details"'))
})

test('members may leave and group owners may remove members', () => {
  assert.ok(compact.includes('user_id = (select auth.uid()) or private.is_conversation_owner(conversation_id)'))
  assert.match(security, /transfer_group_owner_before_delete/i)
  assert.match(security, /The last group member cannot leave/i)
})

test('group size and title are constrained in the database', () => {
  assert.match(security, /A group can contain at most 100 members/)
  assert.match(security, /char_length\(title\) between 1 and 64/i)
  assert.match(security, /conversation_type <> 'group' or title is not null/i)
})

test('group ownership helper is private and client roles cannot truncate chat tables', () => {
  assert.ok(privileges.includes('revoke all on function private.is_conversation_owner(uuid) from public, anon'))
  const normalized = privileges.replace(/\s+/g, ' ')
  assert.ok(normalized.includes('revoke truncate on table public.conversations, public.conversation_members, public.messages from anon, authenticated'))
})

test('group membership RPCs are not left exposed in the public API', () => {
  for (const fn of ['add_group_members', 'remove_group_member', 'update_group_title']) {
    assert.ok(compact.includes('drop function if exists public.' + fn + '('), 'Expected public RPC to be removed: ' + fn)
  }
})

test('group names and member details are visible in the group UI', () => {
  assert.match(chat, /Создать группу/)
  assert.match(chat, /Участники группы/)
  assert.match(chat, /Пригласить участников/)
  assert.match(chat, /sgGroupSender/)
  assert.match(chat, /Администратор/)
})

test('group creation inserts through the creator-scoped RLS policy instead of the failing RPC', () => {
  const createGroup = chat.slice(chat.indexOf('async function createGroup()'), chat.indexOf('async function addGroupMember'))
  assert.match(createGroup, /from\('conversations'\)\.insert/)
  assert.match(createGroup, /created_by:session\.user\.id/)
  assert.match(createGroup, /direct_key:'group:'\+groupId/)
  assert.doesNotMatch(createGroup, /rpc\('create_group_conversation'/)
})

test('public group creation RPC is SECURITY INVOKER and only executable by authenticated users', async () => {
  const rpc = await readFile(new URL('../supabase/migrations/20261229113000_atomic_group_creation.sql', import.meta.url), 'utf8')
  assert.match(rpc, /security invoker/i)
  assert.match(rpc, /revoke all on function public\.create_group_conversation\(text, uuid\[\]\) from public, anon/i)
  assert.match(rpc, /grant execute on function public\.create_group_conversation\(text, uuid\[\]\) to authenticated/i)
})

test('groups are created empty and require invitation acceptance', async () => {
  const inviteFlow = await readFile(new URL('../supabase/migrations/20261229140000_invite_only_group_chat.sql', import.meta.url), 'utf8')
  assert.match(inviteFlow, /create table if not exists public\.group_invitations/i)
  assert.match(inviteFlow, /private\.is_conversation_owner\(conversation_id\)/i)
  assert.match(inviteFlow, /drop policy if exists "Group owners add members" on public\.conversation_members/i)
  assert.match(inviteFlow, /invitee_id = \(select auth\.uid\(\)\)/i)
  assert.match(inviteFlow, /create or replace function public\.accept_group_invitation/i)
  assert.match(inviteFlow, /security invoker/i)
  assert.match(inviteFlow, /set status = 'accepted', responded_at = now\(\)/i)
  assert.match(inviteFlow, /insert into public\.conversation_members\(conversation_id, user_id, role\)/i)
  assert.match(inviteFlow, /Create the group first, then invite participants/)
})

test('the client sends invitations instead of directly adding group members', () => {
  assert.match(chat, /from\('group_invitations'\)\.insert/)
  assert.doesNotMatch(chat, /from\('conversation_members'\)\.insert\(\{conversation_id:active\.id,user_id:person\.id/)
  assert.match(chat, /accept_group_invitation/)
  assert.match(chat, /declineGroupInvitation/)
})
