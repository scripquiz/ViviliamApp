import { Injectable } from '@angular/core';
import { SplashScreen } from '@capacitor/splash-screen';

/**
 * Hides the launch splash once, after the first page has painted.
 *
 * Two layers: the native splash (kept short in capacitor.config so it does not
 * hold back the first frame Play Vitals measures) and the HTML splash
 * (#app-splash in index.html, same colour and logo) that covers the WebView
 * until a real page has drawn. Hiding earlier (e.g. on platform.ready) shows a
 * WebView that has not drawn yet, a white flash in light mode.
 * Fallbacks: launchAutoHide for the native splash, and a timeout in index.html
 * for the HTML splash.
 */
@Injectable({
  providedIn: 'root',
})
export class SplashService {
  private hidden = false;

  hideAfterPaint(): void {
    if (this.hidden) {
      return;
    }
    this.hidden = true;
    // Two frames: the first lets layout run, the second is after paint.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        SplashScreen.hide({ fadeOutDuration: 300 }).catch((error) =>
          console.error('Splash hide failed:', error)
        );
        this.removeHtmlSplash();
      })
    );
  }

  /** Fades out and removes the HTML splash from index.html. */
  private removeHtmlSplash(): void {
    const splash = document.getElementById('app-splash');
    if (!splash) {
      return;
    }
    const root = document.documentElement;
    if (root.classList.contains('legacy-splash')) {
      this.revealOverNativeSplash(root, splash);
      return;
    }
    const remove = () => splash.remove();
    splash.addEventListener('transitionend', remove, { once: true });
    // transitionend does not fire if the transition is skipped.
    setTimeout(remove, 400);
    splash.classList.add('app-splash-hide');
  }

  /**
   * Android 14 and below: the HTML splash is transparent and the native
   * window background shows the logo (see index.html). Fade the app in over
   * it, then restore the page backgrounds.
   */
  private revealOverNativeSplash(root: HTMLElement, splash: HTMLElement): void {
    const app = document.querySelector('ion-app');
    let done = false;
    const onEnd = (event: Event) => {
      // Ignore transitions bubbling up from the page inside ion-app.
      if (event.target === app) {
        finish();
      }
    };
    const finish = () => {
      if (done) {
        return;
      }
      done = true;
      app?.removeEventListener('transitionend', onEnd);
      root.classList.remove('legacy-splash', 'legacy-splash-reveal');
      splash.remove();
    };
    app?.addEventListener('transitionend', onEnd);
    // transitionend does not fire if the transition is skipped.
    setTimeout(finish, 400);
    root.classList.add('legacy-splash-reveal');
  }
}
