import { Injectable } from '@angular/core';
import { SplashScreen } from '@capacitor/splash-screen';

/**
 * Hides the native launch splash once, after the first page has painted.
 * Hiding earlier (e.g. on platform.ready) fades the splash out onto a WebView
 * that has not drawn yet, which shows as a white flash in light mode.
 * capacitor.config launchAutoHide stays on as a fallback.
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
      })
    );
  }
}
