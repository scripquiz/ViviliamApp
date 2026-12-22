package com.viviliam.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;
import org.json.JSONException;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The Capacitor SplashScreen plugin installs and manages the
        // Android 12+ splash screen itself (see SplashScreen.showOnLaunch).
        // Installing a second handler here with a false keep-on-screen
        // condition conflicts with it and dismisses the splash immediately.
        //
        // No edge-to-edge call here: targetSdk 36 makes Android 15+ always
        // edge-to-edge, and the androidx enable helpers call the deprecated
        // bar-colour APIs that Play flags. Android 14 and below use the
        // classic layout with bar colours from styles.xml.
        //
        // Android 11 and below: the plugin's own splash is a second window
        // added between the system bars, so its logo sits higher than the
        // launch window's full-screen-centred logo (a visible upward shift),
        // and its fade-out cross-fades the two (a flicker). Skip it there:
        // launchShowDuration 0 makes the plugin show nothing at launch. The
        // launch window, then splash_window below, keep the same logo in the
        // same place. Android 12+ keeps the plugin's system splash unchanged.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            try {
                config = CapConfig.loadDefault(this);
                config.getPluginConfiguration("SplashScreen")
                    .getConfigJSON()
                    .put("launchShowDuration", 0);
            } catch (JSONException e) {
                config = null;
            }
        }
        super.onCreate(savedInstanceState);

        // All Android versions: BridgeActivity switches to the app theme, so
        // the window background would drop the splash colour and logo before
        // the WebView has painted. Show the same colour and logo in the window
        // and keep the WebView transparent, so that gap shows the logo instead
        // of a blank frame. The HTML splash and the app's body paint over it.
        getWindow().setBackgroundDrawableResource(R.drawable.splash_window);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(Color.TRANSPARENT);
        }

        // Android 15+ (always edge-to-edge): with 3-button navigation the
        // system draws a contrast scrim behind the buttons, white in light
        // mode (windowLightNavigationBar), which showed as a white strip over
        // the red splash. The app already keeps content clear of the bar
        // (SystemBars insetsHandling 'css'), so the scrim is not needed.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            getWindow().setNavigationBarContrastEnforced(false);
        }
    }
}
