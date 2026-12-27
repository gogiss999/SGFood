import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(
  new URL('../supabase/migrations/20261227054207_preserve_chat_messages_on_user_delete.sql', import.meta.url),
  'utf8'
)
const deleteAccount = await readFile(
  new URL('../supabase/functions/delete-account/index.ts', import.meta.url),
  'utf8'
)
const chat = await readFile(
  new URL('../src/Chat.jsx', import.meta.url),
  'utf8'
)

const compactMigration = migration.replace(/\\s+/g, ' ')
const compactDeleteAccount = deleteAccount.replace(/\\s+/g, '')

test('message authors are preserved as historical sender IDs', () => {
  assert.ok(compactMigration.includes('ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_sender_id_fkey'))
})

test('conversation ownership does not cascade-delete on account removal', () => {
  assert.ok(compactMigration.includes('FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL'))
})

test('a conversation containing messages cannot be cascade-deleted', () => {
  assert.ok(compactMigration.includes('FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE RESTRICT'))
})

test('account deletion never explicitly deletes messages or conversations', () => {
  assert.ok(!compactDeleteAccount.includes(".from('messages').delete("))
  assert.ok(!compactDeleteAccount.includes('.from("messages").delete('))
  assert.ok(!compactDeleteAccount.includes(".from('conversations').delete("))
  assert.ok(!compactDeleteAccount.includes('.from("conversations").delete('))
  assert.ok(compactDeleteAccount.includes(".from('conversation_members').delete(") || compactDeleteAccount.includes('.from("conversation_members").delete('))
  assert.ok(compactDeleteAccount.includes('auth.admin.deleteUser(userId)'))
})

test('chat keeps the conversation visible when the other profile is gone', () => {
  assert.ok(chat.includes('Удалённый пользователь'))
  assert.ok(chat.includes('Deleted user'))
  assert.ok(chat.includes('conversation_id'))
})
