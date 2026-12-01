# read.page.ts Cleanup Checklist

Target: `src/app/read/read.page.ts` is 1785 lines today. The goal is about 1200–1350.
Branch: `repository-service`

## Constraints (CLAUDE.md)
- [ ] Keep `ChangeDetectionStrategy.Eager` with Zone.js. Do **not** switch the page to `OnPush`.
- [ ] Keep the Ionic imports from `@ionic/angular/standalone`.
- [ ] Any audio or network listener you extract must still update `signal()` state.
- [ ] Do one item at a time. After each one, run `npm run lint`, `ionic build` and `ionic cap run android`.

---

## Biggest wins

### 1. Simplify the verse-to-HTML loop in `getVers()` (lines 963–1102, saves ~70–90 lines)
- [x] Move the Tamil/English font block out of the loop so it runs once.
- [x] Replace the repeated string building with a `verseHtml(...)` helper that uses template literals.
- [ ] Optional: move this code and `formatVerseText()` (lines 1185–1212) into a `VerseFormatter` service or utility.

### 2. Take the audio setup out of `ionViewDidEnter()` (lines 366–519, saves ~100–130 lines)
- [x] Extract a `prepareChapterAudio()` method.
- [x] Extract `onMetadataLoaded()`.
- [x] Extract `onAudioEnded()`.
- [ ] Move the repeat and sleep-timer logic into `AudioPlayerService`.

### 3. Move config loading and saving out of the page (lines 560–627 and others, saves ~70 lines)
- [ ] Move `CONFIG_KEYS`, `LINE_SPACING_TEXT` and `loadConfigFromDatabase()` into `BibleRepository` or a new `ConfigService`.
- [ ] Move the last-read saves there too: config ids 15–18 in `getVers` and 15–20 in `saveCurrentState`.
- [ ] Give the config ids names (for example `ConfigId.LastBook`) instead of bare numbers.

### 4. Move the audio URL and timing helpers into `AudioPlayerService` (saves ~55 lines)
- [ ] Move `loadAudioTimespan()` and `convertHMS()` (lines 797–851).
- [ ] Move `buildVoiceoverUrl()` (line 1434 onward).
- [ ] Use the shared URL builder in the other places that build the voiceover URL themselves:
  - [ ] `app.component.ts` (lines 1357, 1370, 1418, 1456, 1486, 1529)
  - [ ] `readmarklist.page.ts` (lines 587, 611)
  - [ ] `home.page.ts` (line 163)

---

## Medium wins

### 5. Add an `audioPlayer.resetPosition()` helper (saves ~20–25 lines)
- [ ] Create the helper. It runs the five reset lines: `currentTime = 0`, `audioid.set('')`, `audioCurrentTimeSeconds.set(0)`, `audioDuration.set('')`, `audioCurrentTime.set('0:00')`.
- [ ] Use it in place of the copies at lines 477, 762, 780, 1170 and 1529.
- [ ] Check whether `resetAudioState()` (`app.component.ts:1705`) can reuse it too.

### 6. Remove unused fields and listeners (saves ~20–40 lines)
Search for each one before you delete it.
- [x] `voiceOverLength`
- [x] `prevflag`, `nextflag`
- [x] `versData` (removed with #1)
- [x] `popovermenu`
- [x] `isAudioAvailable` (the template uses `is_audio_available`)
- [ ] `totalBooks` (in use as the last-book fallback, kept)
- [x] `pageloaded`
- [x] `hideIfVerseMode`
- [x] `booktitlefont`, `titlefont` (only `booktitlefont` removed; `titlefont` is used by `verseHtml()`, kept)
- [x] `voiceOverReadingVerse`
- [x] `isBookLoaded`
- [x] `selection`
- [x] the page's own `readMode`, `verseSpacing` and `verseNumberSize` (the template uses the `authservice.*` versions)
- [x] `resumeListener` and `pauseListener` fields (`takeUntilDestroyed` already handles cleanup)
- [x] the pause listener, which only logs
- [x] the unused `vnumber` parameter in `showNotes()`

### 7. Remove the duplication in `dispatchNavigationFlags()` (lines 757–794, saves ~15 lines)
- [ ] Merge the near-identical next and previous blocks into one helper that takes a direction.

### 8. Inline or merge `getNextBookNumber()` and `getPreviousBookNumber()` (lines 1360–1431, saves ~25 lines)
- [ ] Call `this.repo` directly or merge the two methods into one.

### 9. Cut back on logging (saves ~30–40 lines)
- [ ] Remove leftover debugging `console.log` calls or put them behind a debug flag.

---

## Small cleanups

### 10. Add a Toast service (saves ~15 lines)
- [ ] Wrap `@capacitor/toast` in a service in `src/app/core/`. This also fixes a CLAUDE.md rule, which says Capacitor calls belong in dedicated services.
- [ ] Remove the direct `Toast` import from the page.

### 11. Merge the `open*` navigation methods (saves ~8 lines)
- [ ] Combine `openSettings()`, `openBookSelector()` and `openSetBible()` into one `openPage(route)`.

### 12. Read network state from a service (saves ~15 lines)
- [ ] Replace the constructor's network connected/disconnected subscriptions with a `NetworkService` that exposes the state as a signal.

### 13. Tidy imports and comments (saves ~10–15 lines)
- [ ] Remove the outdated "Replace Cordova" comments.
- [ ] Keep only one of `router` and `navctrl`.
- [ ] `ionViewWillLeave` and `ngOnDestroy` both clear `scrollSaveTimer`. Move that into one `clearTimers()` method.
- [ ] Remove imports that are no longer used once the items above are done.

---

## Suggested order
1. [ ] #6 Remove unused code (lowest risk)
2. [ ] #13 Imports and comments
3. [ ] #1 Verse-to-HTML loop
4. [ ] #5 Audio reset helper
5. [ ] #2 Audio setup extraction (test audio repeat and timer on a device)
6. [ ] #7, #8, #11 Small duplication fixes
7. [ ] #4, #10, #12 Moves into services
8. [ ] #3 Move config into a service
9. [ ] #9 Logging cleanup (last)
