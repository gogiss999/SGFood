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

test('message authors are preserved as historical sender IDs', () => {
  assert.match(migration, /ALTER TABLE public\\.messages\\s+DROP CONSTRAINT IF EXISTS messages_sender_id_fkey/i)
})

test('conversation ownership does not cascade-delete on account removal', () => {
  assert.match(migration, /FOREIGN KEY \\(created_by\\)[\\s\\S]*?ON DELETE SET NULL/i)
})

test('a conversation containing messages cannot be cascade-deleted', () => {
  assert.match(migration, /FOREIGN KEY \\(conversation_id\\)[\\s\\S]*?ON DELETE RESTRICT/i)
})

test('account deletion never explicitly deletes messages or conversations', () => {
  assert.doesNotMatch(deleteAccount, /\\.from\\(['"]messages['"]\\)\\s*\\.delete\\s*\\(/i)
  assert.doesNotMatch(deleteAccount, /\\.from\\(['"]conversations['"]\\)\\s*\\.delete\\s*\\(/i)
  assert.match(deleteAccount, /\\.from\\(['"]conversation_members['"]\\)\\s*\\.delete\\s*\\(/i)
  assert.match(deleteAccount, /auth\\.admin\\.deleteUser\\(userId\\)/)
})

test('chat keeps the conversation visible when the other profile is gone', () => {
  assert.match(chat, /Удалённый пользователь/)
  assert.match(chat, /Deleted user/)
  assert.match(chat, /from\\(['"]messages['"]\\)[\\s\\S]*?\\.in\\(['"]conversation_id['"],\\s*ids\\)/)
})
