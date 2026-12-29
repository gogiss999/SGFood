import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const chat = await readFile(new URL('../src/Chat.jsx', import.meta.url), 'utf8')
const layout = await readFile(new URL('../src/chat-layout-fixes.css', import.meta.url), 'utf8')
const migration = await readFile(new URL('../supabase/migrations/20261229100000_chat_replies_and_pinned_messages.sql', import.meta.url), 'utf8')

test('group header stacks its label and create action on narrow screens', () => {
  assert.match(layout, /\.app\.chat-tab-active \.chatFriendsHeading\s*\{[\s\S]*?grid-template-columns:minmax\(0,1fr\)/)
  assert.match(layout, /\.app\.chat-tab-active \.chatFriendsHeading>\.sgCreateGroupToggle/)
})

test('chat list cards have a visible gap and do not touch borders', () => {
  assert.match(layout, /\.app\.chat-tab-active \.chatList\s*\{[^}]*row-gap:\s*9px/s)
})

test('group owners can upload a group avatar using the existing avatars bucket', () => {
  assert.match(chat, /async function uploadGroupAvatar\(event\)/)
  assert.match(chat, /storage\.from\('avatars'\)\.upload\(path,file/)
  assert.match(chat, /from\('conversations'\)\.update\(\{avatar_url\}\)/)
})

test('messages support replies and render reply previews', () => {
  assert.match(chat, /reply_to:replyTarget\?\.id\|\|null/)
  assert.match(chat, /const reply=messages\.find\(x=>x\.id===m\.reply_to\)/)
  assert.match(chat, /className="sgReplyQuote"/)
})

test('pinned messages are shared and refreshed through realtime', () => {
  assert.match(chat, /from\('pinned_messages'\)/)
  assert.match(chat, /table:'pinned_messages'/)
  assert.match(chat, /className="sgPinnedBanner"/)
})

test('database restricts pinned messages to conversation members and authorized pinning roles', () => {
  assert.match(migration, /private\.is_conversation_member\(conversation_id\)/)
  assert.match(migration, /private\.is_conversation_owner\(conversation_id\)/)
  assert.match(migration, /foreign key \(message_id, conversation_id\)/)
})

test('authenticated API role has explicit privileges on the RLS-protected pinned table', async () => {
  const grants = await readFile(new URL('../supabase/migrations/20261229101000_grant_pinned_messages_access.sql', import.meta.url), 'utf8')
  assert.ok(grants.toLowerCase().includes('grant select, insert, delete on table public.pinned_messages to authenticated'))
})

test('iOS chat list controls suppress native long-press text selection', () => {
  assert.match(layout, /\.app\.chat-tab-active \.chatListItem[\s\S]*?-webkit-user-select:\s*none/)
  assert.match(layout, /-webkit-touch-callout:\s*none/)
})

test('conversation settings render as a spaced vertical stack on mobile', () => {
  assert.match(layout, /\.app\.chat-tab-active \.chatPanel > \.chatConversationSettings\s*\{[\s\S]*?flex-direction:\s*column/)
  assert.match(layout, /\.app\.chat-tab-active \.chatConversationSettings > \.chatSettingsButton\s*\{[\s\S]*?min-height:\s*52px/)
})
