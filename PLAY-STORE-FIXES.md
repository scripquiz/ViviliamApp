# Play Store Warnings — Analysis & Fix Plan

Four Play Console warnings: deprecated edge-to-edge APIs, R8 not enabled, slow warm start (71.17% on 3–4 GB devices vs 25.40% overall), slow cold start (14.12% vs 6.83%).

---

## 1. Deprecated edge-to-edge APIs

### Where the calls come from
| Source | What it does |
|---|---|
| `src/app/services/theme.service.ts` | Loads the capawesome plugin and calls `EdgeToEdge.setNavigationBarColor`, `setStatusBarColor`, `setBackgroundColor`. Play names these exact calls. |
| `@capawesome/capacitor-android-edge-to-edge-support` (`capacitor.config.ts` `EdgeToEdgeSupport` block) | Its `enable()` calls `Window.setStatusBarColor` / `setNavigationBarColor` internally. |
| `MainActivity.java` → `WindowCompat.enableEdgeToEdge(getWindow())` | The androidx fallback path below API 35 sets bar colours, so Play flags it too. |

### Why they are no longer needed
- `targetSdk` is 36. On Android 15+ the app is always edge-to-edge and bar colours set through these APIs are ignored.
- Capacitor 8's built-in `SystemBars` replaces this with non-deprecated APIs.
- `SystemBars.setStyle()` in `theme.service.ts` is already correct and stays.

### Fix
1. Uninstall `@capawesome/capacitor-android-edge-to-edge-support`; delete the `EdgeToEdgeSupport` config block and the colour calls in `theme.service.ts`.
2. Remove `WindowCompat.enableEdgeToEdge(getWindow())` from `MainActivity`. With targetSdk 36, Android 15+ is always edge-to-edge, and the androidx helpers call the deprecated bar-colour APIs on older versions. Android 14 and below keep the classic layout, with bar colours set in `styles.xml` (`systemBarBackground` / `lightSystemBars` in `values` and `values-night`).
3. Change `SystemBars.insetsHandling` from `'disable'` to `'css'` (injects `--safe-area-inset-*`, works on old WebViews where `env()` reports 0).
4. Handle insets in the web layer: `ion-header`/`ion-footer` already pad; check custom fixed elements (audio panel, drawers) and use `var(--ion-safe-area-bottom)` etc.
5. Paint `body`/`ion-app` with the theme background for the area behind transparent bars; keep `SystemBars.setStyle(Light/Dark)` for icon contrast.

A residual warning from androidx code guarded by an SDK check (< API 35 only) is harmless.

---

## 2. Enable R8 (minify + resource shrinking)

`android/app/build.gradle` release has `minifyEnabled false`, `shrinkResources false`.

### Fix
```gradle
release {
    signingConfig signingConfigs.release
    minifyEnabled true
    shrinkResources true
    proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
}
```
Ensure `proguard-rules.pro` also has:
```
-keep class com.getcapacitor.community.database.** { *; }
-keep class net.zetetic.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
```

### Roll-out
- Build a release APK and test every plugin on a real device: SQLite, share, clipboard, toast, browser, filesystem, network, screen orientation, keyboard. Stripped classes show as "plugin not implemented" or `ClassNotFoundException` in logcat.
- The AAB includes `mapping.txt` automatically, so Play crash traces stay readable.

### Related cleanup
- `android/gradle.properties`: remove stale `android.suppressUnsupportedCompileSdk=34`.
- `build.gradle`: remove forced Room 2.5.2 / sqlite 2.3.1 ("SDK 33" workaround) if nothing uses Room directly.
- Upgrade `@capacitor-community/sqlite` (`^7.0.3`) to a Capacitor 8 release when available.

---

## 3 & 4. Slow warm start (71%) and slow cold start (14%)

Vitals: cold start slow at ≥ 5 s, warm start slow at ≥ 2 s, measured to the activity's **first frame**.

### A. Native splash holds the first frame (main cause)
- `launchShowDuration: 3000`, `useDialog: false`, splash hidden from `HomePage`. On Android 12+ the plugin keeps the system splash on screen, so the first frame isn't reported until it goes away — 3 s alone exceeds the 2 s warm threshold.
- **Fix:** `launchShowDuration` 0–300 ms; inline HTML splash/skeleton in `index.html` until Angular is ready; remove `showSpinner`.

### B. Back button "exit" turns every relaunch into a full start
- `app.component.ts` calls `navigator.app.exitApp()` / `App.exitApp()` on home → activity finished → next launch rebuilds WebView, Angular, DB, splash.
- Back button handled twice (`platform.backButton.subscribeWithPriority` and `App.addListener('backButton')`).
- **Fix:** `App.minimizeApp()` instead of `exitApp()` (next launch = hot start); keep one handler.

### C. Duplicate database opens at start-up
- `initializeCapacitor()` → `loadLastReadingPosition()` runs before `connectDB()` finishes and calls `databaseService.create()` a second time. `verifyCoreSchema()` runs every launch; `loadLastReadingPosition` retries every 2 s up to 10×.
- **Fix:** single cached `ready()` promise in `DatabaseService`; everyone awaits it; schema check only after install/update (stored version compare).

### D. Other start-up and memory costs
- `webContentsDebuggingEnabled: true` in release → set `false` for Play builds.
- Ensure `SelectivePreloadingStrategy` doesn't preload big routes at start-up; check bundle size.
- Fonts: `font-display: swap`, preload only the first-screen font.
- Lower memory use (big verse lists, heavy DOM) → fewer process kills → more hot starts.
- Later: `androidx.profileinstaller` + Baseline Profile (~15–30% faster cold start).

### Measure
```
adb shell am force-stop com.fredfrank.viviliam
adb shell am start -W -n com.fredfrank.viviliam/com.viviliam.app.MainActivity
```
Check `TotalTime` on a 3–4 GB device, cold and after back-on-home. Vitals update over ~7–28 days.

---

## Order & status
1. [x] **Edge-to-edge** — remove capawesome + colour calls, remove `WindowCompat.enableEdgeToEdge`, `insetsHandling: 'css'`, safe-area padding. *Code done; `ionic build`, `cap sync`, `assembleDebug` pass. Round 2 after device test: header-less pages (home, search, getstarted, startup-language via `.content-center`), search panels/results, read/compare bottom-anchored controls and fullscreen title, bookselector FAB + list, more `.buttons-bottom`, search-settings menu shell now use `--ion-safe-area-*`. Round 3: `body::before/::after` in `global.scss` paint solid theme-coloured strips behind the status and navigation bars (content scrolled under them on Read/Compare; Home showed its grey `#edefee`). Android 16 verified. Round 4: Android 11 showed gaps under the status bar and above the nav bar (the system lays the WebView out between the bars there, but Capacitor still reports their size as insets). An inline script in `index.html` adds `html.legacy-system-bars` on Android < 15, and `global.scss` zeroes `--ion-safe-area-*` for it. Re-test pending on Android ≤14.*
2. [x] **Start-up quick wins** — short native splash + HTML splash, `minimizeApp()`, one back handler, single DB promise, `webContentsDebuggingEnabled: false`. *Code done; `ionic build`, `cap sync`, `app.component.spec` pass. Native splash `launchShowDuration: 300`, no spinner. `index.html` `#app-splash` (same colour as `splashBackground` light/dark, `assets/images/splash-logo.png` at 180px, 240px on Android < 12) stays until `SplashService.hideAfterPaint()` fades it out (Home/Get Started), with a 15 s fallback. Back on Home → `App.minimizeApp()`; the duplicate `App.addListener('backButton')` was removed. `AppComponent.getDatabase()` shares one open between `connectDB()` and `loadLastReadingPosition()`. `verifyCoreSchema` runs only while `localStorage.schemaCheckedBuild` ≠ the app build (recorded once schema + core data are present). Round 2: on Android 12+ the system clips the splash icon to the launcher's icon shape, so the square white logo showed curved edges and then turned square in the HTML splash. Now `splash_logo_round.png` (logo pre-cut to a circle) is inset 17% in `splash_logo_inset.xml`, and the HTML splash shows `assets/images/splash-logo-round.png`; Android < 12 keeps the square 240 logo. Round 3: the native circle was bigger than the HTML one. With no icon background (or one equal to the window background) the system draws the icon at 288dp, not 240dp, so the 17% inset gives ~190dp (inside the 192dp safe circle). `windowSplashScreenIconBackgroundColor` was removed from `values-v31/styles.xml` to make that sizing explicit, and the HTML logo is now 190px. Round 4: a slight flicker between the two logos. The native splash fades out before the WebView's first paint (white WebView frame), and the HTML logo was a file URL that could arrive a frame after the red background. Now the round logo is inlined as a data URI in `index.html`, and on Android 12+ `MainActivity` sets the window background to `drawable/splash_window.xml` (same colour plus the round logo at 190dp) and makes the WebView transparent, so the gap shows the same logo. The first frame is not delayed. Flicker confirmed gone. Round 5: the native logo was clipped flat at the top and bottom, then the full circle appeared. The launcher shape is at most 192dp but only guaranteed to contain the centre ~176dp circle (OEM squircles etc.), and 190dp touched its edges. The inset is now 20% (~173dp), and `splash_window.xml` and the HTML `.splash-logo` are 173dp/173px to match. Device test pending. Round 6: Android 11 showed three logos (stretched square, square on white, square on red). Cause: old `drawable-port-*`/`land-*`/`night*`/`nodpi` `splash.png` files (white 960×1600 artwork) overrode `drawable/splash.xml` in portrait, the plugin scaled them with `CENTER_CROP`, and the window fell back to the app theme until the HTML splash. Fix: the 26 old `splash.png` files were deleted; `splash.xml` now draws `splash_logo_round` at 173dp; `androidScaleType: 'FIT_XY'` keeps the logo at that size; `MainActivity` applies `splash_window` and the transparent WebView on every Android version; the `legacy-splash` class and the square 240px HTML logo were removed. Now there is one red screen and one round 173dp logo from launch to Home on every version, and dark mode is `#1a1a1a` at every stage (the deleted night PNGs were `#111`). The bar colours were left alone: the launch theme's bars would revert to `systemBarBackground` when BridgeActivity switches theme, adding a flicker, and keeping them red until Home would need the deprecated runtime colour APIs. `src/assets/images/splash-logo.png` and `drawable-nodpi/splash_logo.png` are now unused. `ionic build`, `cap sync`, `assembleDebug` pass. Device test pending (Android 11 and 12+, light and dark). Round 7 (Android 11: slight flicker and upward logo shift): on Android 11 and below the plugin adds its splash as a second window between the system bars, so its logo centres higher than the launch window's full-screen logo, and its 200 ms fade cross-fades the two. The HTML splash had the same offset on Android 14 and below, where the WebView sits between the bars. `MainActivity` now sets the SplashScreen `launchShowDuration` to 0 on API < 31 before `super.onCreate`, so the plugin shows nothing there; Android 12+ is unchanged. `index.html` adds `legacy-splash` on Android < 15: html/body and `#app-splash` turn transparent, the HTML logo is hidden and `ion-app` starts at opacity 0, so the transparent WebView shows `splash_window` (same full-screen position, native light/dark colours). `SplashService` fades `ion-app` in over 300 ms, then removes the class; the 15 s fallback in `index.html` removes it too. Android 15+ keeps the HTML splash as before. `ionic build`, `cap sync`, `assembleDebug` pass. Device test pending.*
3. [ ] **R8** — enable, keep rules, full release APK test. *Code done; `assembleRelease` passes. `minifyEnabled`/`shrinkResources` true. `proguard-rules.pro`: removed a stray first line (`app\proguard-rules.pro`) that broke parsing; added the `@CapacitorPlugin`, `com.getcapacitor.community.database.**`, `net.zetetic.**` keeps; `-dontwarn` for errorprone/javax annotations referenced by Tink (androidx.security-crypto via the SQLite plugin), which failed R8 with "Missing class". `res/raw/keep.xml` keeps `@drawable/splash*` and `ic_splash` (the SplashScreen plugin looks them up by name). Removed `android.suppressUnsupportedCompileSdk=34`. `seeds.txt` confirms all 11 plugin classes are kept; no splash resources removed. Room/sqlite forced versions left for step 4. Device test of every plugin pending.*
4. [ ] **Later** — Baseline Profile, SQLite plugin upgrade, Room removal, bundle/memory audit. *Code done; `ionic build`, `cap sync`, `assembleRelease` pass. `@capacitor-community/sqlite` 7.0.3 → 8.1.1 (Capacitor 8 release; SQLCipher 4.17.0; the DB is `no-encryption`; `database.service.ts` API calls unchanged). Removed the `configurations.all` force of Room 2.5.2 / sqlite 2.3.1 and the three "SDK 33" implementation lines: the app uses no Room; the plugin now resolves its own Room 2.6.1 / androidx.sqlite 2.4.0. Added `androidx.profileinstaller:profileinstaller:1.4.1` (installs the AndroidX libraries' bundled Baseline Profiles). A full app Baseline Profile (macrobenchmark module + device run) is optional and not done. Bundle audit: preloading is fine — only `''` (startup) and `home` have `preload: true`. Initial bundle 1.39 MB raw / 256 kB transfer; `main.js` 1.26 MB (234 kB gzip), of which `@ionic/core` is ~700–830 kB. Tried and reverted: moving the side menu and reader drawers into `@defer (on idle)` components saved only ~11 kB. `@ionic/angular/standalone` statically imports `ion-input`, `ion-textarea`, `ion-select`, `ion-toggle`, `ion-searchbar`, `ion-segment`, `ion-menu`, `ion-tab-bar`… (value accessors and nav wrappers), so they land in main whatever the app defers. No further bundle work planned: the bundle loads from local storage in Capacitor, and the size is normal for Ionic + Angular. Device test pending: first launch (copyFromAssets), reading, search, last position, notes, and every plugin.*
