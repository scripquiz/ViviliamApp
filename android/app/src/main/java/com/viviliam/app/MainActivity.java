package com.viviliam.app;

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
    }
}
