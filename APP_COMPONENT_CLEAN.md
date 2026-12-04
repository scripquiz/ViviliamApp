# app.component.ts Cleanup Checklist

_Created: 2026-12-01 · Branch: `read-ts-clean` · Commit: `4b4a1c8`_

File: `src/app/app.component.ts` (2,000 lines)

- **Target after in-file cleanup (steps 1–3):** about 1,250–1,300 lines
- **Target after moving features out (steps 4–5):** about 300–400 lines (mostly relocated code)

Line numbers refer to the commit above and will shift as you edit, so search by method name. Savings are estimates.

## Before starting

- [ ] Read `app.component.html` before removing or renaming any field, method or import (not checked in this analysis)
- [ ] Read the destination services before moving code into them (not checked)
- [ ] Note that the spec is only 29 lines: test audio, share, highlight and search by hand after each step

## Step 1: Remove safe leftovers

- [x] Remove `debugger;` (`:602`, `:623`)
- [x] Remove commented-out `else` blocks (`:601–642`)
- [x] Remove stray `this;` (`:913`)
- [x] Remove debug `console.log` calls (including those inside loops at `:718`, `:755`, and audio URLs at `:1355–1381`)
- [x] Remove unused `OnInit` import and stale "Replace Cordova…" comments (`:1–73`)
- [x] Merge duplicate `@angular/core` and `@ionic/angular/standalone` imports (`:1–73`)

### Check first

- [x] `ionViewDidEnter` (`:445`) is probably never called on the root component. Confirm no page calls it, then remove it and the `ScreenOrientationService` injection if unused
- [ ] Two Android back-button handlers (`:349`, `:401`). Test on a device before removing one
- [x] Network-check code (`:380`, `:419`). Remove only if nothing reads `networkState`
- [x] `initializeCapacitor` (`:389`): remove the try/catch with the stale error message (the spec spies on this method, so keep the method)

## Step 2: Fix bugs (commit separately from the refactor)

- [x] Share in paragraph mode (`:1198`): cleanup appears to run on an empty string, then verse text is added uncleaned (that list also omits `␢ ⒫ ⒯`)
- [x] Audio slider (`:1653`): `removeEventListener` gets a new function each time, so listeners pile up. Use `{ once: true }`

## Step 3: Merge duplicated code

- [x] `StartAudio` (`:1350`): add `voiceoverUrl(ext)` and `applyAudioSource()` (~150 lines)
- [x] `shareContent` (`:1081`): add `cleanShareText()` and `deliverText(text, mode)`; reuse `hidedrawermenu()` for the tail, keeping `compare_popovermenu` behavior (~110 lines)
- [x] `initializeData` (`:676`): one `loadBooks(table)`, filter `<40` for OT/NT, move static `bibleList` to a constant (~65 lines)
- [x] Book arrays (`:125`): declare one `interface Book` (~60 lines)
- [x] `setHighlight` / `removeHighlight` (`:921`): pick the READ or COMPARE list once; keep `dataLoadedCompare = 0` for READ only (~50 lines)
- [x] `colorshow1..10` (`:242`): turn into an array and replace the if/else chains (`:975`, `:999`)
- [x] Config setters (`:1044`, `:1255`): add `saveConfig(id, value)` (~40 lines)
- [x] `saveCurrentReadingState` (`:1947`): loop over `[id, value]` pairs with one parameterized query (~35 lines)
- [x] Lookup loops (`:1814`): use `.find()` (~35 lines)
- [x] `bindBooks` (`:503`): merge the four branches (~30 lines)
- [x] `setFonts` (`:809`) and `setSelectedFont` (`:870`): merge Tamil/English branches, use async/await (~25–30 lines)
- [x] `searchInfo` string (`:475`, `:584`, `:594`): add a helper; make category lists constants
- [x] Drawer hide/show methods (`:786`): reduce repetition
- [x] `doNavigateNext` / `doNavigatePrevious` (`:1717`): combine into one method
- [x] Player reset sequence (`:1327–1813`): add `resetPlayerPosition()`
- [x] `readAloud` / `showTimer` / `playSpead` / `hideControls` (`:1284`): one toggle method
- [x] `convertHMS` (`:1678`): use `padStart`, keeping the same output
- [x] `skipForward` / `skipBackward` (`:1774`): use `Math.min` / `Math.max`
- [x] `ContinuePayAudio` chapter label (`:1622`): use a ternary
- [x] `loadLastReadingPosition` (`:1888`): ensure the DB is open, then load once (~20 lines)
- [x] `checkNetworkAndConnectivity` (`:419`): use async/await (if kept): N/A, removed in step 1

## Step 4: Move voice-over and player

- [ ] Move voice-over logic (`:1280–1813`, ~530 lines) into `AudioPlayerService` or a new voice-over service
- [ ] Update the template and pages to use the service directly (read, getstarted, settings)
- [ ] Remove the 25 get/set pass-throughs (`:271–322`)

## Step 5: Move other features (one at a time)

- [ ] Search drawer (`:462–785`, `:1814–1867`, ~380 lines) into its own component and service; update search and settings pages
- [ ] Share and copy into `providers/share.service.ts`
- [ ] Fonts and config into a settings service
- [ ] Book, highlight and bookmark queries into `core/bible-repository.service.ts`

## Pages that inject `AppComponent`

| Page | Uses |
|---|---|
| addnotes | `drawer` (stubbed in its spec) |
| compare | `hidedrawermenu` |
| getstarted | `play_speed` |
| read | `hidedrawermenu`, `closeAudio`, `hideAudioPanel` |
| readmarklist | `drawer` |
| search | `initializeData` |
| settings | `initializeData`, `setReadAloud` |

## After each step

- [x] `npm run lint`
- [x] `npm test`
- [x] `ionic build`
- [ ] Manual test on Android: audio, share/copy, highlight, search, back button
