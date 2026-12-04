package com.viviliam.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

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
        super.onCreate(savedInstanceState);

        // Android 12+: the system splash fades out before the WebView has
        // painted. Show the same colour and logo in the window and keep the
        // WebView transparent, so that gap shows the logo instead of a blank
        // frame. The HTML splash and the app's body paint over it.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            getWindow().setBackgroundDrawableResource(R.drawable.splash_window);
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().setBackgroundColor(Color.TRANSPARENT);
            }
        }
    }
}
