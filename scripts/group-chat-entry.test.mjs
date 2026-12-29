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
