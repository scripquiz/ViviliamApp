# Handoff: ReadPage cleanup (branch `read-page-clean`)

Checklist: `READ_PAGE_CLEAN.md` (progress 64 / 68). Target file: `src/app/read/read.page.ts`.

## Done
- Phases 1–3 are complete except the Phase 3 device check (line 103): next and previous across a chapter boundary, a book boundary, Genesis 1 and Revelation 22. This needs a phone.
- Phase 4 "Open the DB once" (491.43).
- Phase 4 `var`/`==` cleanup (491.44). Mixed-type comparisons were deliberately left as `==` (listed in the checklist).
- Phase 4 `new Promise` wrappers + console logging (491.45): `new Promise` wrappers were already gone; `showNotes` is now async/await. All `console.*` calls go through the existing `LoggerService` (`src/app/services/logger.service.ts`, env-gated); verbose blocks use `logger.debug`, error paths use `logger.error`. tsc, lint and `ionic build` pass.
- Phase 4 `timeupdate` (491.46): the highlight and scroll follow `timeupdate`. Nav flags and the idle cleanup still use a 1 s interval (reasons in the checklist). Start and stop go through `startProgressVoiceOver()` / `stopProgressVoiceOver()`. Needs a device check: highlight follows the audio, auto-advance at chapter end, panel next/prev while paused, leaving and re-entering the page.

## Next
- Remaining Phase 4 items, from easiest:
  1. Real types instead of `any`. Normalize the settings flags loaded from SQLite (`paragraphMode`, `versenumberShow`, `TextHighlightShow`, `BSI*Show`, `fullscreenMode`, `defaultBibleId`) to one type, then make the remaining `==` strict.
  2. Larger: `AudioPlayerService` (signals) and a SQLite repository service.

## Ruled out / notes
- Keep `ChangeDetectionStrategy.Eager`.
- The tab bar lives in `tabslink.page`, so `ViewChild` can't reach it. Keep the single `getElementById` in `setChromeVisible`.
- `DatabaseService.create()` already caches connections, so the page-level cache only avoids repeat `isDBOpen` round-trips and duplicate code.
- `AuthserviceProvider` settings have mixed runtime types (e.g. `paragraphMode = '0'` compared `== 0`; `defaultBibleId = 3` compared `== '5'`). Don't blindly switch those to `===`.
- Remaining `.then` calls (constructor `platform.ready()`, `saveCurrentState`) are deliberate fire-and-forget from sync contexts.
