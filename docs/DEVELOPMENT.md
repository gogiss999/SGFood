# SGFood — developer notes

## Project layout

- `src/App.jsx` — application shell, navigation, profile, diary, planner and settings.
- `src/Chat.jsx` — community chat UI and message interactions.
- `src/MusicPlayer.jsx` — shared community music player.
- `src/data.js` — seed food catalogue, empty first-run state and nutrition calculations.
- `src/db.js` — IndexedDB persistence and JSON backup import/export.
- `src/styles.css` — visual design and component styles.
- `src/chat-layout-fixes.css` — app viewport, dock and chat layout rules.
- `supabase/migrations/` — ordered production database changes.
- `supabase/functions/` — server-side Edge Functions.
- `tests/e2e/` — browser-level flows; `scripts/*.test.mjs` — Node regression tests.

## Local development

Use Node.js 22.

```sh
npm install
npm test
npm run build
npm run dev
```

Playwright tests are run separately with `npm run test:e2e`. They require the configured browser binaries and a running test environment.

## Data ownership and persistence

- Diary, profile, meals, water, medicine reminders and weight history are stored locally in IndexedDB.
- `writeState` snapshots each state at call time and serializes writes. Do not bypass it with direct writes to the same IndexedDB key.
- Users should export a JSON backup before clearing site data or changing devices.
- A new installation must not invent personal measurements. Keep first-run profile fields empty until the user supplies them.
- Existing saved state must be migrated deliberately; never overwrite a non-empty profile with seed defaults.

## Supabase rules

- Every exposed `public` table must have RLS enabled and explicit policies.
- Use `(select auth.uid())` in row policies when the value is statement-constant.
- Authorization helpers that are not public RPC endpoints belong in the non-exposed `private` schema.
- Any `SECURITY DEFINER` function must pin `search_path`, schema-qualify referenced objects, and have narrowly granted EXECUTE permissions.
- Do not use user-editable `raw_user_meta_data` for authorization.
- Apply database DDL through reviewed migrations. Never run destructive SQL against production as an ad-hoc fix.
- Verify every migration with a schema query and Supabase Security / Performance / Health issues after applying it.

## Shared music limits

The UI, database constraint and Storage bucket must agree:
- Maximum individual audio file: 6 MiB.
- Total community music storage quota: 150 MiB.
- Users can delete only tracks whose `owner_id` matches their authenticated user ID.
- Ownerless tracks retained after account deletion are community history and must not become deletable by all authenticated users.

## Release process

1. Create a focused branch from `main`.
2. Make changes in small, reviewable commits.
3. Run `npm test` and `npm run build`.
4. Open a pull request. The required GitHub Actions checks must pass.
5. Review the diff and database migration separately.
6. Merge to `main` only after checks pass; the main-branch workflow deploys to Cloudflare Workers.
7. Verify the deployment run and the live Worker before asking for device testing.

## CSS maintenance

- Keep the global app-shell geometry in one place.
- Keep the dock's position in one authoritative rule; theme styles should change appearance, not geometry.
- Chat keyboard adjustments belong in the chat-specific section.
- Avoid adding another `!important` override to compensate for a conflicting earlier rule. Edit the owning rule instead.
- When changing iOS viewport behavior, verify both installed standalone PWA and Safari browser mode.
