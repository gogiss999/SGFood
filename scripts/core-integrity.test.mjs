import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createInitialState } from '../src/data.js'

const database = await readFile(new URL('../src/db.js', import.meta.url), 'utf8')
const layout = await readFile(new URL('../src/chat-layout-fixes.css', import.meta.url), 'utf8')
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8')
const migration = await readFile(
  new URL('../supabase/migrations/20261228172847_security_and_integrity_cleanup.sql', import.meta.url),
  'utf8'
)

test('fresh profiles never contain invented personal measurements', () => {
  const state = createInitialState()
  assert.equal(state.profile.name, '')
  assert.equal(state.profile.sex, '')
  assert.equal(state.profile.age, '')
  assert.equal(state.profile.height, '')
  assert.equal(state.profile.weight, '')
  assert.equal(state.profile.goalWeight, '')
  assert.deepEqual(state.weightLog, [])
})

test('queued persistence snapshots state and serializes writes', () => {
  assert.match(database, /let writeQueue\s*=\s*Promise\.resolve\(\)/)
  assert.match(database, /JSON\.parse\(JSON\.stringify\(value\)\)/)
  assert.match(database, /writeQueue\.then\(\(\)\s*=>\s*persistSnapshot\(snapshot\)\)/)
})

test('community music deletion is restricted to the track owner', () => {
  assert.match(migration, /using \(owner_id = \(select auth\.uid\(\)\)\)/)
  const policyStart = migration.indexOf('create policy "Users delete own community music"')
  const policyEnd = migration.indexOf(';', policyStart)
  const deletePolicy = policyStart >= 0 && policyEnd >= 0 ? migration.slice(policyStart, policyEnd) : ''
  assert.ok(deletePolicy, 'Owner-only delete policy must exist')
  assert.doesNotMatch(deletePolicy, /owner_id\s+is\s+null/i)
})

test('music file size is consistently limited to 6 MiB in SQL and Storage', () => {
  assert.match(migration, /file_size between 1 and 6291456/i)
  assert.match(migration, /file_size_limit = 6291456/i)
})

test('conversation membership helper is private and uses a pinned search_path', () => {
  assert.match(migration, /private\.is_conversation_member/)
  assert.match(migration, /set search_path = ''/i)
  assert.match(migration, /revoke all on function private\.is_conversation_member\(uuid\) from public, anon, authenticated/i)
})

test('direct-conversation RPC remains authenticated and pins its search_path', () => {
  assert.match(migration, /create or replace function public\.start_direct_conversation/)
  assert.match(migration, /revoke all on function public\.start_direct_conversation\(uuid\) from public, anon/i)
  assert.match(migration, /grant execute on function public\.start_direct_conversation\(uuid\) to authenticated/i)
})

test('foreign keys used for ownership and playback lookups are indexed', () => {
  for (const index of [
    'conversation_members_user_id_idx',
    'conversations_created_by_idx',
    'music_tracks_owner_id_idx',
    'music_playback_track_id_idx',
    'music_playback_updated_by_idx'
  ]) assert.ok(migration.includes(index), `Missing index: ${index}`)
})

test('the app shell, dock and chat use one authoritative layout system', () => {
  assert.equal((layout.match(/(^|\\n)\\.app\\s*\\{/g) || []).length, 1)
  assert.equal((layout.match(/\\.app\\s*>\\s*\\.bottomNav\\s*\\{/g) || []).length, 1)
  assert.equal((layout.match(/\\.chatConversationFullscreen\\s*\\{/g) || []).length, 1)
  assert.equal((layout.match(/\\.chatPanelHasConversation \\.chatComposer\\s*\\{/g) || []).length, 1)
  assert.match(layout, /\\.app\\s*\\{[\\s\\S]*?inset:\\s*0;/)
  assert.match(layout, /\\.app\\s*>\\s*\\.bottomNav\\s*\\{[\\s\\S]*?bottom:\\s*0;/)
  assert.match(layout, /padding:\\s*env\\(safe-area-inset-top,\\s*0px\\)\\s+0\\s+0;/)
  assert.doesNotMatch(layout, /bottom:\\s*calc\\(/)
  assert.doesNotMatch(layout, /body::after|inset-block-end:\\s*calc\\(/)
  assert.doesNotMatch(styles, /\\.bottomNav\\s*\\{[^}]*position\\s*:/)
  assert.doesNotMatch(styles, /\\.chatComposer\\s*\\{[^}]*position\\s*:/)
})
