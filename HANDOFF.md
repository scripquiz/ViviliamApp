# Handoff: ReadPage cleanup (branch `read-page-clean`)

Checklist: `READ_PAGE_CLEAN.md` (progress 61 / 68). Target file: `src/app/read/read.page.ts`.

## Done
- Phases 1–3 are complete except the Phase 3 device check (line 103): next and previous across a chapter boundary, a book boundary, Genesis 1 and Revelation 22. This needs a phone.
- Phase 4 "Open the DB once" is committed (491.43).
- Phase 4 `var`/`==` cleanup (491.44): every `var` became `let`, and 51 comparisons became `===`/`!==`. Mixed-type comparisons were deliberately left as `==` (listed in the checklist). tsc, lint and `ionic build` pass.

## Next
- Remaining Phase 4 items, from easiest:
  1. Remove the `new Promise` wrappers around code that's already async.
  2. Put the large `console.log` blocks behind a debug flag (e.g. the TextHighlightShow comparison logs around `read.page.ts:556`).
  3. Replace the 1 s `progressInterval` polling with `timeupdate` (in `startProgressVoiceOver`).
  4. Real types instead of `any`. Normalize the settings flags loaded from SQLite (`paragraphMode`, `versenumberShow`, `TextHighlightShow`, `BSI*Show`, `fullscreenMode`, `defaultBibleId`) to one type, then make the remaining `==` strict.
  5. Larger: `AudioPlayerService` (signals) and a SQLite repository service.

## Ruled out / notes
- Keep `ChangeDetectionStrategy.Eager`.
- The tab bar lives in `tabslink.page`, so `ViewChild` can't reach it. Keep the single `getElementById` in `setChromeVisible`.
- `DatabaseService.create()` already caches connections, so the page-level cache only avoids repeat `isDBOpen` round-trips and duplicate code.
- `AuthserviceProvider` settings have mixed runtime types (e.g. `paragraphMode = '0'` compared `== 0`; `defaultBibleId = 3` compared `== '5'`). Don't blindly switch those to `===`.
