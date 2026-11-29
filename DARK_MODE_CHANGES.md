# Dark Mode: Follow the System Theme

Status: **planned, not started**. No code has been changed yet. Branch: `standalone`.

Goal: the app follows the phone's light/dark setting automatically, with no in-app dark mode toggle.

---

## 1. How it works today

`src/app/services/dark-mode.service.ts` holds a `DarkModeState` BehaviorSubject with 4 flags: `globalDarkMode`, `readDarkMode`, `compareDarkMode` and `searchDarkMode`. Each flag is saved to localStorage.

- **Global flag:** toggles `body.dark-theme`, sets an inline `body.style.backgroundColor` (`#1a1a1a` / `#f4ecdd`) and the `theme-color` meta tag, and calls `console.log`.
- **Page flags:** `applyPageDarkMode(page, selector)` toggles `ion-content.dark-mode` on that page.
- **System bars:** `updateStatusBar(page?)` sets them through `SystemBars.setStyle` and EdgeToEdge.

### Where it's used

| File | What it does |
|---|---|
| `src/app/app.component.ts` | Calls `updateStatusBar` (~401, 425, 432); `toggleReadDarkMode()` (~1300), `toggleCompareDarkMode()` (~1305) |
| `src/app/pages/read/read.page.ts` | Subscribes to `darkModeState$` (~48, 72, 111, 148, 327–348) |
| `src/app/pages/compare/compare.page.ts` | Subscribes (~32, 54, 90, 93, 149–170) |
| `src/app/pages/search/search.page.ts` | Subscribes (~33, 65, 83–111, 151–159) |
| `settings.page.ts` / `settings.page.html` | "Dark Mode" accordion with the Global Dark Mode `ion-toggle` (ts ~36, 71, 119–120, 266–285; html ~204–211) |
| `src/testing/page-testing.providers.ts` | `createDarkModeService()` spy mock (13–50, 98) |

Line numbers are approximate. Search by name before editing.

---

## 2. Problems found

1. **It stops following the phone after the first launch.** `initializeDarkMode()` saves the system value to localStorage on first run. The `matchMedia` change listener only acts when that key is `null`, so after the first launch system changes are ignored.
2. **A broken starter theme turns on by itself.** `src/theme/variables.scss` lines ~214–386 hold the Ionic starter block `@media (prefers-color-scheme: dark)`. It applies whenever the phone is dark and conflicts with `body.dark-theme`. Some of its values are wrong:
   - `--ion-color-success: transparent`
   - `--ion-color-dark: #f4f5f8` (inverted)
   - `.ios body`: background `#000` with `--ion-text-color: #000`
3. **White flash and white splash screen in dark mode.**
   - In `styles.xml`, the base `AppTheme` parent is `Theme.AppCompat.Light.DarkActionBar`.
   - `capacitor.config.ts` sets SplashScreen `backgroundColor: '#ffffff'`.
   - There is no `values-night/` folder. `drawable-night*` splash images exist, but the colours around them stay light.
4. **Too many moving parts:** 4 flags, page-level `dark-mode` classes, 3 page subscriptions that each set the status bar, menu toggles in `app.component.ts`, an inline body background and debug logs.
5. **Hard-coded light colours** in the `<style>` block in `src/index.html` (19 `body.dark-theme` overrides marked `!important`) and in `src/global.scss`, which has `!important` dark overrides at ~88–387 and light-only `body:not(.dark-theme) ion-menu.search-settings-menu` rules at ~719–764.
6. **A misnamed folder:** `android/app/src/main/res/valuesv-34` should be `values-v34`. Android currently ignores everything in it.

---

## 3. Options (choose one before starting)

| Option | Description | Notes |
|---|---|---|
| **A. System only** | Follow the phone, with no setting | What was originally asked for; least code |
| **B. System plus override** | Settings offers "Theme: System default / Light / Dark", defaulting to System | The most common Android pattern; about 1 extra signal and 1 localStorage key |
| **C. A or B plus a reading theme** | Separate light/sepia/night theme for the Read page only | Common in reading apps; only needed if users read at night with the phone in light mode |

Steps 1–4 below are the same for every option. B and C only add to them.

---

## 4. Implementation plan

### Step 1: New `ThemeService` (replaces `DarkModeService`)

Write it as a new standalone service using `inject()` and `signal()`. Keep Capacitor calls inside the service and update the signal in native listeners, as CLAUDE.md requires.

```ts
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly mq = window.matchMedia('(prefers-color-scheme: dark)');
  readonly isDark = signal(this.mq.matches);

  constructor() {
    this.mq.addEventListener('change', e => this.isDark.set(e.matches));
    // The Android WebView can miss the change event while the app is in the background
    if (Capacitor.isNativePlatform()) {
      App.addListener('resume', () => this.isDark.set(this.mq.matches));
    }
    effect(() => this.apply(this.isDark()));
  }

  private apply(dark: boolean) {
    document.body.classList.toggle('dark-theme', dark); // keep the class name: ~25 SCSS files rely on it
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#1a1a1a' : '#ffffff');
    if (Capacitor.isNativePlatform()) {
      SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
      // plus the existing EdgeToEdge status/nav bar colour calls from updateStatusBar()
    }
  }
}
```

- Clear the old keys once: `localStorage.removeItem(...)` for the 4 keys in `DarkModeService.STORAGE_KEYS`.
- Inject the service early (in `app.component.ts` or an app initializer) so it runs at startup.
- Option B: add `mode = signal<'system'|'light'|'dark'>(stored ?? 'system')` and make `isDark` a `computed` from `mode` and the system value.

### Step 2: Remove the old setting and its plumbing

- [x] `settings.page.html`: remove the Dark Mode accordion and toggle. For option B, replace it with a 3-option selector.
- [x] `settings.page.ts`: remove the dark mode fields, `loadDarkModeStates()` and the toggle handler.
- [x] `app.component.ts`: remove `toggleReadDarkMode()` and `toggleCompareDarkMode()` and their menu items in the template, and replace the `updateStatusBar` calls.
- [x] `read.page.ts`, `compare.page.ts`, `search.page.ts`: remove the `darkModeState$` subscriptions and the `applyPageDarkMode` / `updateStatusBar` calls.
- [x] `compare.page.scss` (~line 368): change the `ion-content.dark-mode` selector to `body.dark-theme`. Check the read and search SCSS for `.dark-mode` selectors too.
- [x] Delete `dark-mode.service.ts` once nothing references it.
- [x] `src/testing/page-testing.providers.ts`: replace `createDarkModeService()` with a `ThemeService` mock.

### Step 3: CSS

- [x] `src/theme/variables.scss`: delete the whole `@media (prefers-color-scheme: dark)` block (~214 to the end of the file).
- [x] `src/index.html`: add a tiny inline script at the top of `<body>` so the first paint isn't light:
  ```html
  <script>if (matchMedia('(prefers-color-scheme: dark)').matches) document.body.classList.add('dark-theme');</script>
  ```
  For option B, this script must also read the stored override.
- [x] Keep `<meta name="color-scheme" content="light dark">`.
- [ ] Later (optional): move the hard-coded light colours in `index.html` and `global.scss` into CSS variables, which removes the `!important` dark overrides.

### Step 4: Android native

- [x] `res/values/styles.xml`: change the `AppTheme` parent from `Theme.AppCompat.Light.DarkActionBar` to `Theme.AppCompat.DayNight.DarkActionBar`.
- [x] Add `res/values-night/colors.xml` (and `styles.xml` if needed) with a dark window and splash background, e.g. `#1a1a1a`.
- [x] Android 12+ splash: set `windowSplashScreenBackground` in `values-v31` and add a night variant (`values-night-v31`).
- [x] `capacitor.config.ts`: the SplashScreen `backgroundColor: '#ffffff'` is a single static value. Remove it or make sure the native night resources take over.
- [x] Rename `res/valuesv-34` to `res/values-v34`, then check that its contents still make sense.
- [x] No WebView forced darkening is needed. With targetSdk 33 or higher, the WebView doesn't darken pages unless the app enables it, so the CSS theme won't be darkened twice.
- [x] Don't touch `android/app/src/main/assets/public/` (it's generated).

---

## 5. Verification

- [x] `npm run lint` and `npm test`
- [x] `ionic build` and `npx cap sync android`, then `ionic cap run android`
- [ ] Switching the phone between dark and light while the app is open: the app follows immediately.
- [ ] Switching while the app is in the background, then resuming: the app follows.
- [ ] Cold start in dark mode: no white splash and no white flash.
- [ ] Status bar and navigation bar icons are readable in both modes on Read, Compare, Search and Home.
- [ ] Upgrading from an old install with saved dark mode keys: the old values are ignored.

---

## 6. Where to start tomorrow

1. Choose option A, B or C (section 3).
2. Create `src/app/services/theme.service.ts` (Step 1).
3. Then delete the `@media` block in `src/theme/variables.scss` (Step 3), which is a quick fix you can see right away.
