import { Injectable, effect, signal } from '@angular/core';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';

const DARK_BG = '#1a1a1a';
const LIGHT_BG = '#ffffff';

/** localStorage keys written by the old DarkModeService. */
const LEGACY_KEYS = [
  'globalDarkMode',
  'readDarkMode',
  'compareDarkMode',
  'searchDarkMode',
];

/**
 * Follows the device light/dark setting. There is no in-app override.
 * Toggles `body.dark-theme` and keeps the Android system bars in sync.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly mq = window.matchMedia('(prefers-color-scheme: dark)');
  readonly isDark = signal(this.mq.matches);

  constructor() {
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));

    this.mq.addEventListener('change', (e) => this.isDark.set(e.matches));

    if (Capacitor.isNativePlatform()) {
      // The WebView can miss the change event while the app is in the
      // background, and Android may reset the bar style on resume.
      App.addListener('resume', () => {
        this.isDark.set(this.mq.matches);
        void this.applySystemBars(this.isDark());
      });
    }

    effect(() => this.apply(this.isDark()));
  }

  private apply(dark: boolean): void {
    // Keep the class name: many SCSS files rely on it.
    document.body.classList.toggle('dark-theme', dark);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? DARK_BG : LIGHT_BG);
    void this.applySystemBars(dark);
  }

  private async applySystemBars(dark: boolean): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    try {
      await SystemBars.setStyle({
        style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
      });

      const color = dark ? DARK_BG : LIGHT_BG;
      const { EdgeToEdge } = await import(
        '@capawesome/capacitor-android-edge-to-edge-support'
      );
      if (typeof EdgeToEdge.setNavigationBarColor === 'function') {
        await EdgeToEdge.setNavigationBarColor({ color });
      }
      if (typeof EdgeToEdge.setStatusBarColor === 'function') {
        await EdgeToEdge.setStatusBarColor({ color });
      }
      if (typeof EdgeToEdge.setBackgroundColor === 'function') {
        await EdgeToEdge.setBackgroundColor({ color });
      }
    } catch (error) {
      console.error('Error updating system bars:', error);
    }
  }
}
