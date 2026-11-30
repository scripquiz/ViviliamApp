# Handoff: ReadPage cleanup (branch `read-page-clean`)

Checklist: `READ_PAGE_CLEAN.md` (progress 60 / 68). Target file: `src/app/read/read.page.ts`.

## Done
- Phases 1–3 are complete except the Phase 3 device check (line 103): next and previous across a chapter boundary, a book boundary, Genesis 1 and Revelation 22. This needs a phone.
- Phase 4 "Open the DB once" is done. It added a cached `openDatabase()` helper used by `ionViewDidEnter` and `loadData`, and `loadData` now awaits `platform.ready()` instead of nesting `.then`. tsc, lint and `ionic build` pass. Not committed yet.

## Next
- Commit the current change (style: `read page cleanup 491.43`).
- Remaining Phase 4 items, from easiest:
  1. `var` → `const`/`let`, `==` → `===`. Watch string/number comparisons such as `appstartesstae == '0'` and `isAudioPlaying == 1`; check the types before switching to `===`.
  2. Remove the `new Promise` wrappers around code that's already async.
  3. Put the large `console.log` blocks behind a debug flag.
  4. Replace the 1 s `progressInterval` polling with `timeupdate` (in `startProgressVoiceOver`).
  5. Real types instead of `any`.
  6. Larger: `AudioPlayerService` (signals) and a SQLite repository service.

## Ruled out / notes
- Keep `ChangeDetectionStrategy.Eager`.
- The tab bar lives in `tabslink.page`, so `ViewChild` can't reach it. Keep the single `getElementById` in `setChromeVisible`.
- `DatabaseService.create()` already caches connections, so the page-level cache only avoids repeat `isDBOpen` round-trips and duplicate code.
