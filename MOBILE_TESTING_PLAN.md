# Viviliam – Mobile Device Testing Plan (Android, pre-release)

How to use: work top to bottom. Tick each box `[x]` only when the **Expected** result is seen on a real device.
Log failures in the table at the end (ID, device, steps, screenshot).

---

## 0. Release Blockers – check BEFORE building the release

| # | Item | Where | Action / Expected |
|---|------|-------|-------------------|
| B1 | `webContentsDebuggingEnabled: true` | `capacitor.config.ts` | Set `false` for release (else anyone can inspect the WebView via `chrome://inspect`). |
| B2 | `cleartext: true`, `allowMixedContent: true` | `capacitor.config.ts` | Confirm every remote URL is `https`; disable both if possible. |
| B3 | `android:allowBackup="true"` | `AndroidManifest.xml` | Decide intentionally (Google auto-backup of `viviliam.db` – see `USER_DATA_BACKUP_PLAN.md`). |
| B4 | `delete from vers` when `_IS_UPDATE_BIBLE == 0` | `getstarted` | Bible-data update path wipes highlights/bookmarks/notes. Verify with test U-1…U-6 below. |
| B5 | `rows.item(0)` read without row-count check | `addnotes.page.ts` ~L101-105 | Test N-8 (open notes for a verse that has no row). |
| B6 | Notes SQL built by string concatenation | `addnotes.page.ts` `saveNotes` | Test N-4…N-7 (quotes, `<>`, Tamil, emoji). |
| B7 | Hard-coded “Daily Audio 491.60” title | `home.page.html` | Remove/replace version number before release. |
| B8 | Legacy cloud-backup overlay (`isbackup`) on More page | `more.page.html` | Confirm it can never appear (M-12). |
| B9 | Font Awesome loaded from CDN | `read.page.html`, `compare.page.html` | Icons break offline – test X-OFF-4. Consider bundling locally. |
| B10 | Privacy Policy text mentions “register for an account” / `support@viviliam.com` | `more-private-policy` | Confirm text matches what the app actually does & Play Console Data Safety form; confirm the email address is correct. |
| B11 | Version numbers | `package.json`, `android/app/build.gradle` (`versionCode`, `versionName`), More page | All agree and `versionCode` > the version on Play Store. |

---

## 1. Test Setup

### 1.1 Builds
- [ ] S-1 Build with `npm run android:release:apk` (or `:aab` for Play upload). Build completes with no errors.
- [ ] S-2 APK is signed with the release key (install over Play Store version must succeed – see U-tests).
- [ ] S-3 `ionic build --prod` shows no budget/compile warnings you haven't reviewed.

### 1.2 Device matrix (minimum)
| Device | Why |
|--------|-----|
| Android 15/16 phone (edge-to-edge enforced) | Status bar / nav bar insets |
| Android 10–12 phone | Older WebView, gesture vs. 3-button nav |
| Small screen (≤5.5") | Overflow, drawers, pager rows |
| Tablet or foldable | Landscape layouts |

For each device record: model, Android version, WebView version (Settings → Apps → Android System WebView).

### 1.3 Install scenarios (each must be run at least once)
- [ ] S-4 **Fresh install** (uninstall first, clear data).
- [ ] S-5 **Upgrade install** over the current Play Store version with existing highlights / bookmarks / notes (section U).
- [ ] S-6 **Reinstall after uninstall** (checks `allowBackup` restore behaviour).

---

## 2. First Launch Flow (fresh install)

### Splash / Startup (`/startup`)
- [ ] F-1 Launch app → splash shows ~3 s, no white flash, no stretched logo.
- [ ] F-2 Status bar is not covering content after splash (edge-to-edge).
- [ ] F-3 App routes to Select Language on first launch.

### Select Language (`/startup-language`)
- [ ] F-4 Logo, “Select Language”, both buttons (தமிழ், English) and help text visible; Tamil renders correctly (no boxes).
- [ ] F-5 Tap **தமிழ்** → goes to Select Default Bible showing Tamil Bibles only.
- [ ] F-6 Hardware back → returns to language (or exits) – no blank screen.
- [ ] F-7 Repeat with **English** → English Bibles only.

### Select Default Bible (`/startup-default-bible`)
- [ ] F-8 Each Bible shows title – language and description.
- [ ] F-9 Tap a Bible → row turns green, sample verse appears, “X - language will be your default Bible” text and **Next** appear.
- [ ] F-10 Tap a different Bible → highlight moves, sample verse updates.
- [ ] F-11 Before selection **Next** is hidden.
- [ ] F-12 Header back arrow → returns to language page.
- [ ] F-13 Tap **Next** → goes to Get Started.

### Get Started (`/getstarted`)
- [ ] F-14 Tap **GET STARTED** → progress bar increments 0→100 %, message updates, no freeze/ANR.
- [ ] F-15 Tap **ENTER** *before* DB import completes → must not crash or enter with empty DB (record behaviour).
- [ ] F-16 Double-tap **GET STARTED** quickly → import does not run twice / no duplicate rows.
- [ ] F-17 Send app to background during import, return → import finishes or resumes cleanly.
- [ ] F-18 Rotate during import → progress keeps going.
- [ ] F-19 After 100 % tap **ENTER** → Home (Today tab).
- [ ] F-20 Kill app & relaunch → goes straight to Home (no onboarding again).
- [ ] F-21 Default Bible chosen in onboarding is the one shown on Read page.

---

## 3. Bottom Tabs (`tabslink`)
- [ ] T-1 Five tabs visible: Home, Read, Compare, Search, More; icons + labels render.
- [ ] T-2 Each tab opens its page; active tab highlighted.
- [ ] T-3 Tab bar not hidden behind gesture bar / 3-button nav (Android 15+).
- [ ] T-4 Switching tabs keeps state (Read stays on same chapter, Search keeps results).
- [ ] T-5 Keyboard open on Search → tab bar doesn't float above keyboard awkwardly.

---

## 4. Home Page

### Segments
- [ ] H-1 Segments Today / Events / Misc switch content; default is Today.

### Today tab
- [ ] H-2 Daily Bible Verse card shows a verse in default language.
- [ ] H-3 Daily Bible Quote card shows.
- [ ] H-4 Audio section shows loading spinner, then the audio card.
- [ ] H-5 Card title – confirm “491.60” removed (B7).
- [ ] H-6 Each track: Play → plays, icon becomes Pause; Pause → pauses.
- [ ] H-7 Play track B while A plays → A stops, B plays.
- [ ] H-8 Seek slider: drag → audio jumps; time labels update; drag while playing doesn't stutter.
- [ ] H-9 Per-track repeat button → badge count updates; track repeats that many times.
- [ ] H-10 **Play All** → tracks play sequentially; button becomes **Stop**; Stop ends playback.
- [ ] H-11 Repeat-all button + badge → whole list repeats.
- [ ] H-12 Lock screen while playing → audio continues (or record that it stops).
- [ ] H-13 Leave Home tab while playing → behaviour is acceptable (stops or continues, no double audio when returning).
- [ ] H-14 Offline (airplane mode) then open Today → “Using cached data – no internet connection” or “Showing saved audio”.
- [ ] H-15 Offline with no cache → error card; **Retry** after reconnecting loads audio.
- [ ] H-16 “No audio today” state → **Refresh** button works.
- [ ] H-17 Link cards open in browser: dmverse, bible-plan, daily-quiz, prayer-request, word-search. Back from browser returns to app.
- [ ] H-18 Version text at bottom matches release version.

### Misc tab
- [ ] H-19 One Year Bible Plan, Announcements, Sample Games, ScripQuiz, Competition each open the correct URL.

### Events tab
- [ ] H-20 Events Instructions, Leaderboard, Memory Game, Puzzle, Quiz (quiz.viviliam.in) each open the correct URL.
- [ ] H-21 Offline: tapping a link shows browser error, app does not crash.

---

## 5. Read Page

### Header
- [ ] R-1 Book title + chapter shown; tap → Book Selector.
- [ ] R-2 Version name shown; tap → Select Bible.
- [ ] R-3 Ellipsis (⋮) → popover with Reading, Font, Notes, Bookmarks, Highlights.
- [ ] R-4 Font Awesome icons render (online and offline – B9).

### Chapter navigation
- [ ] R-5 Next arrow → next chapter; at last chapter of a book → first chapter of next book.
- [ ] R-6 Prev arrow → previous chapter; Genesis 1 prev → no crash (stays or hidden).
- [ ] R-7 Revelation 22 next → no crash.
- [ ] R-8 Scroll resets to top on chapter change.
- [ ] R-9 Swipe gestures (if any) don't conflict with Android back gesture.

### Verse display
- [ ] R-10 Verse numbers show/hide per Settings → Verse Number.
- [ ] R-11 Paragraph mode on → verses flow as paragraphs; bookmark icons hidden; Verse Spacing disabled.
- [ ] R-12 BSI: BSI Number and Red Letter toggles take effect.
- [ ] R-13 Tamil text renders properly at all text sizes.

### Verse tap → action drawer
- [ ] R-14 Tap verse → verse highlighted grey, action drawer opens.
- [ ] R-15 Tap second verse → multi-select works (or replaces – record behaviour).
- [ ] R-16 **Notes** → Add Notes page for that verse.
- [ ] R-17 **Bookmark** → red bookmark icon appears beside verse; tap again on same verse → toggles/removes.
- [ ] R-18 **Share** → Android share sheet with verse text + reference.
- [ ] R-19 **Copy** → toast shown; paste in another app shows correct text + reference.
- [ ] R-20 Highlight colours 1–10 → each applies correct colour; persists after app restart.
- [ ] R-21 Remove-highlight → colour removed.
- [ ] R-22 Close (X) → drawer closes, selection cleared.
- [ ] R-23 Hardware back with drawer open → closes drawer (not the page).

### Notes icon on verse
- [ ] R-24 Verse with note shows notes icon; tap → popup with note text.
- [ ] R-25 Popup Edit → Add Notes page with existing text; Close → popup closes.

### Reading drawer (⋮ → Reading)
- [ ] R-26 Line Spacing 1x / 1.5x / 2x apply immediately.
- [ ] R-27 Verse Spacing 1x / 1.5x / 2x apply; disabled in paragraph mode.
- [ ] R-28 Verse Number Size Small / Medium / Large apply.
- [ ] R-29 Settings persist after app restart.

### Font drawer (⋮ → Font)
- [ ] R-30 Each font in list applies (Tamil and English).
- [ ] R-31 Text size slider 1–5 changes text live.
- [ ] R-32 Persist after restart.

### Audio (Bible audio)
- [ ] R-33 Speaker icon visible only for Bibles with audio and in CHAPTER mode.
- [ ] R-34 Tap speaker → audio panel opens; Play → audio plays; speaker icon animates.
- [ ] R-35 Pause / Play toggles; seek slider moves and seeks; time labels correct.
- [ ] R-36 Prev / Next chapter buttons → load and play adjacent chapter; Read page follows.
- [ ] R-37 Speed popover: .75x … 1.75x each change speed.
- [ ] R-38 Timer: 2/3/5/7/10 chapters → stops after N chapters; Off cancels.
- [ ] R-39 Repeat button → label cycles Off / Repeat N; chapter repeats.
- [ ] R-40 Read-aloud mode: Voice Only vs Highlight; Highlight highlights current verse and auto-scrolls.
- [ ] R-41 Read-aloud icon muted/disabled in paragraph mode.
- [ ] R-42 Close panel → audio stops (or continues – record).
- [ ] R-43 Audio over end of book → moves to next book or stops cleanly.
- [ ] R-44 Incoming call / other app playing audio → our audio pauses; resumes or stays paused sensibly.
- [ ] R-45 Offline → audio unavailable message, no crash.

### Verse mode & landscape
- [ ] R-46 Verse mode (from search/marks): Prev / Next verse, **Full Chapter** loads whole chapter.
- [ ] R-47 Rotate to landscape → layout adjusts; maximize/minimize images in verse mode work.
- [ ] R-48 Landscape prev/next verse images work.
- [ ] R-49 Full Screen Mode (Settings) → header/tabs hide; tap to reveal (record behaviour).

### Search result banner
- [ ] R-50 Open a verse from Search → “Search Result” banner with **Read Page**; tap → returns to normal reading position.

---

## 6. Book Selector
- [ ] BS-1 Opens on Books segment; current book bold.
- [ ] BS-2 Book list shows number, name, chapter count (Tamil names for Tamil Bible).
- [ ] BS-3 Tap book → Chapters grid; tap chapter → Verses grid; tap verse → ✓ goes to Read at that verse.
- [ ] BS-4 Tap ✓ after only book+chapter → opens chapter.
- [ ] BS-5 Search bar filters books (English and Tamil typing); clearing restores list.
- [ ] BS-6 Back arrow → returns **without** changing reading position.
- [ ] BS-7 Hardware back → same as BS-6.
- [ ] BS-8 Books with 1 chapter (Obadiah, Jude etc.) work.

---

## 7. Select Bible (`/setdefaultbible`)
- [ ] SB-1 Tamil Bibles then English Bibles listed with descriptions.
- [ ] SB-2 Speaker icon shows only on audio-enabled Bibles.
- [ ] SB-3 Tap a Bible → returns, Read/Compare page shows same chapter in new Bible.
- [ ] SB-4 Back arrow → no change.
- [ ] SB-5 Switching Bible while audio plays → audio stops or switches cleanly.

---

## 8. Add / Edit Notes (`/addnotes`)
- [ ] N-1 Shows verse text, reference “Book C:V (Bible)”, empty textarea, “Max 500 chars”.
- [ ] N-2 Type note → **SAVE** → back to page; notes icon on verse; appears in Notes list.
- [ ] N-3 Edit existing note → existing text preloaded; save updates (not duplicates).
- [ ] N-4 Text with apostrophe `David's` and quotes `"test"` → saves and displays correctly (B6).
- [ ] N-5 Text with `<b>` / `>` → saved without crash (stripped by design).
- [ ] N-6 Tamil text and emoji → saved and shown correctly.
- [ ] N-7 Exactly 500 chars → accepted; typing beyond 500 blocked.
- [ ] N-8 Open notes for a verse with no existing note row → no crash/blank page (B5).
- [ ] N-9 Save empty note → behaviour acceptable (deletes note or blocked).
- [ ] N-10 Back without saving → nothing saved.
- [ ] N-11 Keyboard doesn't hide textarea/SAVE; Tamil keyboard (Gboard Tamil) input works.

---

## 9. Mark Lists – Notes / Bookmarks / Highlights (`/readmarklist`)
Run for each of the three lists.
- [ ] L-1 Title matches list type; back arrow returns.
- [ ] L-2 Empty list → “X are not available!”; **Delete All** hidden.
- [ ] L-3 Cards show book, C:V, Bible name; highlights show colour circle; notes show text.
- [ ] L-4 Filter: ALL, WEB, KJV, BSI, ERV, ETB filter correctly.
- [ ] L-5 Sort by Date and by Chapter, each sort-by direction correct.
- [ ] L-6 Pager: next/prev, page number + Go, invalid page (0, 999, blank) handled.
- [ ] L-7 Card ⋮ → **Read** opens Read at that verse.
- [ ] L-8 Card ⋮ → **Compare** opens Compare at that verse.
- [ ] L-9 Card ⋮ → **Edit**: notes → Add Notes; highlights → colour drawer (Edit hidden on Bookmarks).
- [ ] L-10 Change highlight colour from drawer → card & Read page update.
- [ ] L-11 Card ⋮ → **Delete** → confirm dialog; Cancel keeps; OK removes and Read page no longer shows mark.
- [ ] L-12 **Delete All** → confirm; all removed for that type only (other types untouched!).
- [ ] L-13 Audio play/pause on BSI & KJV cards only; other Bibles have no play button.
- [ ] L-14 Tap empty area closes highlight drawer / popups.
- [ ] L-15 Open via Compare popover too; current list hidden from popover.

---

## 10. Compare Page
- [ ] C-1 Shows same verse in every enabled Bible, in Settings order.
- [ ] C-2 Version label images show/hide per Settings → Show Label; no broken image icons.
- [ ] C-3 Verse numbers per setting.
- [ ] C-4 Book title → Book Selector; version → Select Bible.
- [ ] C-5 Prev / Next arrows move chapter/verse.
- [ ] C-6 Verse mode: Prev, **Full Chapter**, Next.
- [ ] C-7 Tap verse → drawer with **Share** and **Copy only** (no Notes/Bookmark/Highlight), height smaller.
- [ ] C-8 Share & Copy content correct.
- [ ] C-9 ⋮ popover → Notes, Bookmarks, Highlights open lists.
- [ ] C-10 Theme / text size / font from Read apply here too.
- [ ] C-11 All Bibles disabled in Settings except default → still works.

---

## 11. Search Page
- [ ] SR-1 Placeholder image before first search.
- [ ] SR-2 Type English word → Enter key or → button runs search; input read-only during search.
- [ ] SR-3 Tamil word search works (Tamil keyboard).
- [ ] SR-4 Results show highlighted term; info text shows counts.
- [ ] SR-5 Pager prev/next, page number + Enter, Go; invalid numbers handled.
- [ ] SR-6 Tap result → Read page at verse with Search Result banner.
- [ ] SR-7 Return to Search tab → results still present.
- [ ] SR-8 Empty search / single character / special characters (`'`, `%`, `"`) → no crash, no SQL error.
- [ ] SR-9 No results → clear message.
- [ ] SR-10 Gear → side menu opens from right.

### Search settings side menu
- [ ] SR-11 Bible select changes search Bible.
- [ ] SR-12 Category select (whole Bible / OT / NT / custom) – From/To book selects appear when needed; Tamil names for Tamil Bible.
- [ ] SR-13 From book after To book → handled.
- [ ] SR-14 Options Exact / Any / All return different, correct results for a multi-word query.
- [ ] SR-15 Close menu by swipe, back button and tapping outside.

---

## 12. Settings Page
- [ ] ST-1 Bible Reading and Compare accordions expand/collapse.
- [ ] ST-2 Default Bible select → Read page uses new Bible.
- [ ] ST-3 Full Screen, Paragraph, Verse Number, BSI Number, BSI Red Letter toggles → effect visible on Read immediately and after restart.
- [ ] ST-4 Compare: default Bible shown at top with “Default”.
- [ ] ST-5 Drag reorder Bibles → Compare page order matches; persists after restart.
- [ ] ST-6 Toggle Bible show/hide → Compare reflects it.
- [ ] ST-7 Show Label toggle → Compare labels.
- [ ] ST-8 **Restore Default** → all settings reset (and user marks NOT deleted).
- [ ] ST-9 Back arrow and hardware back return to More.

---

## 13. More Page
- [ ] M-1 Version shown matches release (B11).
- [ ] M-2 Privacy Policy opens, scrolls, back works (review B10).
- [ ] M-3 Report Error → opens email/form correctly.
- [ ] M-4 Contact → opens email app with correct address.
- [ ] M-5 Settings → Settings page.
- [ ] M-6 Rate Viviliam → Play Store listing.
- [ ] M-7 Share Viviliam → share sheet with correct Play Store link.
- [ ] M-8 YouTube → channel opens (app or browser).
- [ ] M-9 WhatsApp → opens WhatsApp; if not installed → graceful fallback.
- [ ] M-10 Bible Topics → topics page.
- [ ] M-11 Life Events → life events page.
- [ ] M-12 Backup overlay never appears (B8).

### Bible Topics / Topic Detail
- [ ] M-13 Language segment தமிழ் / English switches labels.
- [ ] M-14 Scope select All / OT / NT / per-book filters topics; empty filter shows “No topics…” text in correct language.
- [ ] M-15 Tap topic → detail with “Loading verses…” then reference cards with verses.
- [ ] M-16 Language switch on detail reloads verses in that language.
- [ ] M-17 Topic with no verses → “No verses found…”.
- [ ] M-18 Back works from both pages.

### Life Events / Event Detail
- [ ] M-19 Language segment switches labels.
- [ ] M-20 Each event opens detail with verses; back works.

---

## 14. Cross-Cutting Tests (run on every device)

### Hardware/gesture back button
- [ ] X-1 Back from every page above goes to the logical previous page (never a blank screen).
- [ ] X-2 Back closes: drawers, popovers, side menu, notes popup, audio panel, action sheets – before leaving the page.
- [ ] X-3 Back on Home root → exits app (or asks to confirm).

### Orientation
- [ ] X-4 Rotate on every page → no layout break, no lost state; screen-orientation lock behaves as intended.

### Theme & display
- [ ] X-5 Device dark mode on/off → text readable on all pages (check `--app-text-primary` icons).
- [ ] X-6 Android font size “Largest” and display size “Largest” → no clipped buttons/text.
- [ ] X-7 Edge-to-edge (Android 15+): header not under status bar, tab bar not under nav bar, drawers fully visible.
- [ ] X-8 Gesture navigation vs 3-button navigation.

### Network
- [ ] X-OFF-1 Launch completely offline → app works for reading/search/compare/marks.
- [ ] X-OFF-2 Toggle airplane mode while on Home → cache notice shows; turning on reloads.
- [ ] X-OFF-3 Slow network (Developer options / hotspot) → spinners, no hang.
- [ ] X-OFF-4 Offline: Read & Compare icons (Font Awesome) still render (B9).

### Lifecycle
- [ ] X-9 Background app 1 min / 30 min and resume → same page & position.
- [ ] X-10 “Don't keep activities” (Developer options) → app restores without crash.
- [ ] X-11 Force stop & relaunch → settings and marks persist.
- [ ] X-12 Low storage device → DB import error handled.

### Keyboard
- [ ] X-13 Tamil keyboard on Search, Book Selector search, Notes.
- [ ] X-14 Keyboard dismisses when tapping outside / on back.

### Performance
- [ ] X-15 Long chapter (Psalm 119) scrolls smoothly; verse tap responsive.
- [ ] X-16 Rapid chapter Next ×20 → no crash or wrong chapter.
- [ ] X-17 Memory: play audio 30 min → no crash/battery drain abnormalities.

### Security / release checks
- [ ] X-18 `chrome://inspect` on PC with device connected → release app WebView **not** listed (B1).
- [ ] X-19 No console errors/red toasts during the full run (check via debug build).

---

## 15. Upgrade / User-Data Safety (most important – section U)
Install current Play Store version first.
- [ ] U-1 Create: 3 highlights (different colours), 3 bookmarks, 3 notes (one with Tamil, one with apostrophe), across 2 Bibles. Change several settings.
- [ ] U-2 Install new release APK over it (do **not** uninstall).
- [ ] U-3 Launch → no onboarding repeated (unless intended).
- [ ] U-4 All highlights, bookmarks, notes still present in lists AND on Read page.
- [ ] U-5 All settings preserved.
- [ ] U-6 If the release includes a Bible DB update, repeat U-1…U-5 specifically through that path (B4: `delete from vers`).
- [ ] U-7 Uninstall → reinstall → record whether data is restored (allowBackup, B3).

---

## 16. Final Sign-off
- [ ] All B-items resolved or consciously accepted.
- [ ] All sections passed on every device in the matrix.
- [ ] AAB uploaded to Internal testing track first and installed from Play Store on one device.
- [ ] Play Console pre-launch report reviewed (crashes, accessibility, security warnings).

### Failure log
| ID | Device / Android | Steps | Expected | Actual | Screenshot | Fixed? |
|----|------------------|-------|----------|--------|------------|--------|
|    |                  |       |          |        |            |        |
