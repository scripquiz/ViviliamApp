# ReadPage Cleanup Checklist

**File:** `src/app/read/read.page.ts` (2,658 lines)

How to use: change `- [ ]` to `- [x]` when a task is done. Work through the phases in order. Each candidate was checked against `read.page.html` and the rest of the codebase.

**Progress:** 68 / 68 done

---

## Phase 1: Remove unused code (low risk, roughly 400+ lines)

### 1.1 Unused methods
- [x] `checkAudioAvailability` (`read.page.ts:206`). Never called.
- [x] `checkConnectionQuality` (`read.page.ts:964`). Never called.
- [x] `setDefaultBibleInfo` (`read.page.ts:1068`). Never called.
- [x] `resetAudioForNewChapter` (`read.page.ts:2148`, private). Never called.
- [x] `playReadAloud` (`read.page.ts:2418`). Old voice-over code.
- [x] `progressVoiceOver` (`read.page.ts:2499`). Old voice-over code.
- [x] `swipeLeft`, `swipeRight`, `onSwipe`. They only call `alert()`.
- [x] `playAudio`
- [x] `hideAudio`. It has a bug too: `this.audio.pause;` is missing `()`.
- [x] `toggledrawer`
- [x] `skipForward`, `skipBackward`
- [x] Check first: tap the share and copy buttons in the drawer to confirm nothing reaches `shareVerse`, `sharePassage` or `copyToClipboard` through `appComponent` or a dynamic template. Confirmed on device; the drawer uses `app.component.ts`.
- [x] `shareVerse`, `sharePassage`, `copyToClipboard`. Remove only after the check above.
- [x] `formatShareText`. Only those three methods used it.

> Keep `pauseReadAloud`: `stopReadAudioPlayback` calls it, and the template uses that method (line 153).

### 1.2 Unused fields
- [x] `voiceOverStarted`, `isAudioDisplay`. Written but never read.
- [x] `bookmarkicon`, `selected_bible_language`. Never used.
- [x] `timeSpan`, `voice_over_current`, `audioplaying`, the page's own `audioid`. Only used by dead code.
- [x] `@ViewChild('audio') audio`
- [x] Page-level `isAudioPlaying`. First point the network toast at `appComponent`'s state, then remove it.

### 1.3 Unused imports and injections
- [x] `Clipboard` import. Only used by dead methods.
- [x] `ShareService` injection. Only used by dead methods.
- [x] `scroller`. Never used.
- [x] `wakeLock` injection. The code calls `appComponent.wakeLockService` instead.
- [x] `FormsModule`. Remove it if the template has no `ngModel`.

### 1.4 Dead statements and noise
- [x] `this.authservice.verseList;` (`read.page.ts:353`). It does nothing.
- [x] `const authservice = this.authservice;` in the constructor
- [x] Unused `resultData` variables
- [x] Leftover `' ' + ' '` string joins. None found in the current file.
- [x] `ngOnInit`, which only logs
- [x] Stale comments: `filepath: d:\vivcaptest11…`, "Remove the old progressVoiceOver…", "ADD THIS", "Fix 1–7" and "CRITICAL FIX"
- [x] Phase 1 check: `ionic build` and `npm run lint` pass, and on a device, reading and audio still work

---

## Phase 2: Fix the cleanup and SQL bugs

### 2.1 Subscriptions are never cleaned up
- [x] Unsubscribe `network.disconnected$` and `connected$` with `takeUntilDestroyed(inject(DestroyRef))`.
- [x] Unsubscribe `platform.resume` and `pause`.
- [x] Stop `screenorientation.onChange()` from adding a new subscription every time `loadData` runs.
- [x] Clear `progressInterval` in `ngOnDestroy`.

### 2.2 `removeEventListener` removes nothing
- [x] Store each `appComponent.audio` handler in a field, or use an `AbortController` signal, so it can be removed. At the moment `ended` handlers stack up and the end-of-chapter logic can fire several times.

### 2.4 SQL injection and transactions
- [x] Use `?` parameters in `getVers`.
- [x] Use `?` parameters in `handleScroll`.
- [x] Use `?` parameters in `showNotes` (`'select * from vers where vid=' + vid`).
- [x] Use `?` parameters in `saveCurrentState`.
- [x] Put the 6 updates in `saveCurrentState` in one transaction.

### 2.5 and 2.6 Smaller bugs
- [x] Debounce the DB write in `handleScroll` (about 300–500 ms).
- [x] Replace the `alert()` in `handleScroll` with a log.
- [x] Make `show_notes_pop` a boolean. It's set to both `'0'`/`'1'` and `0`/`1` at the moment.
- [x] Phase 2 check: build and lint pass, and audio stays correct after several chapter changes and leaving and re-entering the page

---

## Phase 3: Fix navigation and remove duplication

### 3.1 Navigation logic errors (section 2.3 of the original report)
- [x] `gotoNextVers`: remove or fix the dead `currentBook > totalBooks` branch. Removed; `getVers` sets the nav state.
- [x] `getVers`: change `currentBook == totalChapters` to compare `currentChapter`. Also compares against the new `lastBookNumber` (`MAX(booknumber)`), because `totalBooks` is a count and is wrong for partial Bibles such as NT-only.
- [x] Previous-book path: set the audio URL before `setTotalChaptersGotoLast` calls `getVers`, and set `scrollmode = 'NEW'`. `setTotalChaptersGotoLast` no longer calls `getVers`; the path calls `await this.getVers()` after the audio setup.

### 3.1b Remaining SQL fix (found during Phase 2)
- [x] Done with the shared `writeConfigValues()` helper, which `saveCurrentState` also uses. `getVers` last-read update (`read.page.ts:1230`, the `var qry`/`qry2`/`qry3`… block for config ids 15–17 and up): use `?` parameters and one `executeSet` transaction, like `saveCurrentState`. Better still, reuse a shared helper so both places write the reading position the same way.

### 3.2 Refactors
- [x] Extract `navigateToChapter(book, chapter, { gotoLast? })` to replace the 4 duplicate blocks in `gotoNextVers` (lines 1721–1957) and `gotoPrevVers` (lines 1960–2146). This saves about 300 lines. Done as `navigateToChapter(book, chapter | 'last', highlight)` plus `beginNavigation()` / `cancelNavigation()`. Also fixes `navInprogress` staying at 1 (and the progress interval never restarting) at the end and start of the Bible.
- [x] Extract `buildVoiceoverUrl()` to replace the 6 places that build the URL. Takes `'mp3' | 'json'`; covers navigation, `ionViewDidEnter` and `loadAudioTimespan`.
- [x] Merge `setTotalChapters` and `setTotalChaptersGotoLast` using a flag. Done as `setTotalChapters(gotoLast = false)`.
- [x] Extract `updateOrientation()`, which is repeated about 4 times. Done as `updateOrientation(anyLandscape = false): boolean`.
- [x] Add a `setChromeVisible(visible)` helper for the header and tab bar. Done as `setChromeVisible(visible, { transition? })` with `HEADER_HEIGHT = 76`.
- [x] Replace the 6 calls to `document.getElementById('myTabBar')` with `ViewChild` or `Renderer2`, null-safe. The tab bar lives in `tabslink.page`, so `ViewChild` can't reach it; there is now one null-safe `getElementById` inside `setChromeVisible`, styled through `Renderer2`.
- [x] Replace the `colorshow1..10` if/else chain with a loop or array. Uses a `Set` of highlight colours plus a 1..10 loop.
- [x] Use a regex or lookup map in `formatVerseText`. (`formatShareText` was removed in Phase 1.)
- [x] Use an id→key map in `loadConfigFromDatabase`. Done with `CONFIG_KEYS` (Map) and `LINE_SPACING_TEXT`; ids 10, 19 and 33 keep their extra handling.
- [x] Use `.filter(v => v.selected).length` for `selectedCount`. The model field is `isSelected`.
- [x] Phase 3 check: next and previous work across a chapter boundary, a book boundary, Genesis 1 and Revelation 22

---

## Phase 4: Architecture (longer term)

- [x] Create an `AudioPlayerService` with `signal()` state, so the page stops changing `appComponent` fields directly. (491.48; audio methods still on `AppComponent`; checked on device)
- [x] Move SQLite access into a repository service. Done as `BibleRepository` (`src/app/core/bible-repository.service.ts`): config read/write (one `executeSet` transaction), scroll position, chapter verses, single verse, chapter/book counts and next/previous/last book. `read.page.ts` has no SQL and no `DatabaseService` left; `openDatabase()` and `writeConfigValues()` were replaced by `repo.open()` and `repo.saveConfigValues()`. Checked on device.
- [x] Open the DB once, not in both `ionViewDidEnter` and `loadData`. Both now call the cached `BibleRepository.open()`; `loadData` also drops its redundant `platform.ready().then` nesting (it awaits instead) and logs and stops if the open fails.
- [x] Replace the 1-second polling interval with the audio element's `timeupdate` event. The verse highlight and scroll now follow `timeupdate` (handler stored in `timeUpdateHandler`, removed by `stopProgressVoiceOver()` in `ngOnDestroy`, `ionViewWillLeave` and `beginNavigation`). The page now scrolls only when the highlighted verse changes, where before it re-scrolled every second. The nav flags and the paused/not-started cleanup still use a 1 s interval, on purpose: the audio panel sets the flags while audio is paused (no `timeupdate` then), `ended` fires after the last `timeupdate`, and app.component's 250 ms reset loop has to run before the page dispatches. A timespan mismatch no longer skips the nav dispatch.
- [x] Replace `any` with real types and unions. Page fields now have real types (`string`/`number`/`boolean`, `Subscription | null`, timer handles). `AuthserviceProvider` keeps its `any` fields; the page normalizes on read: book, chapter and total counts go through `Number()`, and on/off flags (`versenumberShow`, `TextHighlightShow`, `BSI*Show`, `fullscreenMode`) go through `ReadPage.isOn()`, which accepts `'1'`/`1`/`true`. Also typed `formatVerseText`, `selectItem`, `beginNavigation`, `navigateToChapter` highlight and `showNotes` params; `voiceover` is now always numeric. Fixed the `'opacityshowe'` typo (bottom nav class).
- [x] Use `const`/`let` instead of `var`, and `===` instead of `==`. All `var` → `let`. 51 comparisons made strict where both sides are provably the same type (non-numeric string literals, lengths/indexOf, flags only ever assigned `0`/`1`). Deliberately left loose because values arrive in mixed types from SQLite/defaults: `paragraphMode`, `versenumberShow`, `TextHighlightShow`, `BSI*Show`, `fullscreenMode`, `defaultBibleId`/`bibleId`, `vnumber`, book/chapter numbers, and `== ''` checks (`userId`, `lastread_bible`). Resolved with the "real types" item: these values are now normalized (`Number()`, `String()`, `isOn()`) and all comparisons in `read.page.ts` are strict.
- [x] Remove the unneeded `new Promise` wrappers around code that's already async. Already gone after the Phase 1–3 refactors; the only `new Promise` left wraps `requestAnimationFrame` in `restoreScrollPosition` and is needed. Also converted `showNotes` from a `.then` chain to `async`/`await`. The remaining `.then` calls are deliberate fire-and-forget from sync contexts (constructor `platform.ready()`, `saveCurrentState` called from the pause handler).
- [x] Put the large `console.log` debug blocks behind a debug flag. Reused the existing `LoggerService` (env-gated) instead of a new flag: every `console.*` now goes through `this.logger`. Error logs that used `log` (wake lock, setTotalChapters/Books, getPreviousBookNumber, timespan load) now use `logger.error`. The SETTINGS/AUDIO debug dump (with its wrong "Total Bibles: 6"), the config-loaded, timespan and getNextBookNumber blocks were collapsed into single `logger.debug` calls, which never print in production.

> Keep `ChangeDetectionStrategy.Eager` until the audio and network callbacks all update signals. Only then think about OnPush.
