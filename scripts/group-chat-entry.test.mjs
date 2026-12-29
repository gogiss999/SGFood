import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const chat = await readFile(new URL('../src/Chat.jsx', import.meta.url), 'utf8')

test('chat header exposes a dedicated create-group action', () => {
  assert.match(chat, /aria-label=\{ru\?'Создать группу':'Create group'\}/)
  assert.match(chat, /setFriendsOpen\(true\);setSettingsOpen\(false\);setGroupComposer\(true\)/)
})

test('group creation stores the group and adds selected members', () => {
  assert.match(chat, /conversation_type:'group'/)
  assert.match(chat, /groupSelected\.map\(p=>\(\{conversation_id:created\.id,user_id:p\.id,role:'member'\}\)\)/)
})

test('group membership changes refresh the member conversation list', () => {
  assert.match(chat, /table:'conversation_members'/)
  assert.match(chat, /table:'conversations'/)
  assert.match(chat, /async function addGroupMember\(person\)/)
  assert.match(chat, /conversation_id:active\.id,user_id:person\.id,role:'member'/)
})

test('group messages use the shared conversation history and realtime stream', () => {
  assert.match(chat, /from\('messages'\)\.select\('id,conversation_id,sender_id,body,created_at,reply_to'\)\.eq\('conversation_id',active\.id\)/)
  assert.match(chat, /filter:'conversation_id=eq\.'\+active\.id/)
  assert.match(chat, /active\.isGroup&&m\.sender_id!==session\.user\.id/)
})

test('group creation uses one atomic server operation and reports failures', async () => {
  assert.match(chat, /supabase\.rpc\('create_group_conversation',\{p_title:title,p_member_ids:memberIds\}\)/)
  assert.match(chat, /finally\{\s*setBusy\(false\)\s*\}/)
  assert.match(chat, /SGFood group creation failed/)
  assert.doesNotMatch(chat, /from\('conversations'\)\.insert\(\{direct_key:'group:'/)
})

test('atomic group RPC runs as the authenticated caller and grants no anonymous access', async () => {
  const migration = await readFile(new URL('../supabase/migrations/20261229113000_atomic_group_creation.sql', import.meta.url), 'utf8')
  assert.match(migration, /security invoker/i)
  assert.match(migration, /revoke all on function public\.create_group_conversation\(text, uuid\[\]\) from public, anon/i)
  assert.match(migration, /grant execute on function public\.create_group_conversation\(text, uuid\[\]\) to authenticated/i)
  assert.match(migration, /insert into public\.conversation_members/)
})
