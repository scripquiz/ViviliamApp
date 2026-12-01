# Handoff: ReadPage cleanup (branch `read-page-clean`)

Checklist: `READ_PAGE_CLEAN.md` (progress 66 / 68). Target file: `src/app/read/read.page.ts`.

## Done
- Phases 1–3 are complete except the Phase 3 device check (line 103): next and previous across a chapter boundary, a book boundary, Genesis 1 and Revelation 22. This needs a phone.
- Phase 4 "Open the DB once" (491.43).
- Phase 4 `var`/`==` cleanup (491.44).
- Phase 4 `new Promise` wrappers + console logging (491.45): all `console.*` calls go through `LoggerService` (`src/app/services/logger.service.ts`, env-gated).
- Phase 4 `timeupdate` (491.46). Needs a device check: highlight follows the audio, auto-advance at chapter end, panel next/prev while paused, leaving and re-entering the page.
- Phase 4 real types (491.47): page fields typed; settings from `AuthserviceProvider` normalized on read with `Number()` / `String()` / `ReadPage.isOn()`; every comparison in `read.page.ts` is now strict. Needs a device check: the `'opacityshowe'` → `'opacityshow'` typo fix changes the bottom nav class, so confirm the nav fades/shows correctly; also check verse numbers, red letters and BSI numbers still toggle from settings.

- Phase 4 `AudioPlayerService` (491.48): `src/app/services/audio-player.service.ts` holds the read-aloud state as signals. `read.page.ts`/`.html` read and write it directly (`audioPlayer.X()` / `.set()` / `.update()`). `AppComponent` keeps get/set accessors with the old names, so its template, its audio methods (`stopAudio`, `PauseAudio`, …) and `settings`/`getstarted` pages still work unchanged. The `<audio>` element and audio methods still live on `AppComponent`; `audioPlayer.audioEl` is set in `AppComponent.ngAfterViewInit` but not yet used. Initial values changed from `undefined` to `0` / `''` / `[]` / `null`. Needs a device check: play/pause, speed, sleep timer, repeat, panel next/prev, and the speaker icon switching on the read page.

## Next
- Larger Phase 4 items:
  1. A SQLite repository service.
  2. Optional follow-up: move the audio methods from `AppComponent` into `AudioPlayerService` (using `audioEl`) and drop the accessors.
- Optional: `read.page.html` still compares `authservice.versenumberShow === '1'` and `paragraphMode !== '1'` (lines 147, 154). These only work while the values are strings; expose `isOn()` results as page getters if they ever load as numbers.

## Ruled out / notes
- Keep `ChangeDetectionStrategy.Eager`.
- The tab bar lives in `tabslink.page`, so `ViewChild` can't reach it. Keep the single `getElementById` in `setChromeVisible`.
- `DatabaseService.create()` already caches connections, so the page-level cache only avoids repeat `isDBOpen` round-trips and duplicate code.
- `AuthserviceProvider` keeps its `any` fields (other pages depend on them). Settings are normalized in the page through `isOn()` / `Number()` rather than changing the service.
- Remaining `.then` calls (constructor `platform.ready()`, `saveCurrentState`) are deliberate fire-and-forget from sync contexts.
