import { Injectable } from '@angular/core';
import { AppLauncher } from '@capacitor/app-launcher';

/**
 * Opens links in the device's default browser app (outside this app),
 * unlike @capacitor/browser which shows an in-app Custom Tab.
 * On the web, AppLauncher falls back to a new browser tab.
 */
@Injectable({ providedIn: 'root' })
export class ExternalLinkService {
  async open(url: string): Promise<void> {
    await AppLauncher.openUrl({ url });
  }
}
