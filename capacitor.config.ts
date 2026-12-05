import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fredfrank.viviliam',
  appName: 'Viviliam',
  webDir: 'www/browser',
  plugins: {
    SystemBars: {
      // Pads the WebView on old WebViews (< 140); on newer ones passes the
      // real insets through and injects --safe-area-inset-* CSS variables.
      insetsHandling: 'css',
    },
    SplashScreen: {
      // Kept short: on Android 12+ the native splash holds back the first
      // frame, which Play Vitals measures for cold/warm start. The HTML splash
      // in index.html (same colour and logo) covers the rest until the first
      // page has painted and SplashService removes it.
      launchShowDuration: 300,
      launchAutoHide: true,
      // No backgroundColor: native res/values(-night) colours provide the
      // light/dark splash background so it follows the system theme.
      // Android 12+: useDialog false keeps the native Theme.SplashScreen
      // (values-v31), with no handoff to a second image, which caused the
      // flicker. Android 11 and below: the plugin shows the same 'splash'
      // drawable as the launch windowBackground. FIT_XY fills the screen with
      // the layer-list colour and keeps the logo at its fixed 173dp
      // (CENTER_CROP scaled the logo up).
      androidSplashResourceName: 'splash',
      androidScaleType: 'FIT_XY',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
      useDialog: false,
    },
    // Remove or minimize StatusBar plugin to avoid deprecated APIs
    // StatusBar: {
    //   backgroundColor: "#FFFFFF",
    //   style: "dark",
    //   overlaysWebView: false
    // },
    // Network plugin configuration
    Network: {
      // Actively detect network changes
      enableNetworkEvent: true,
      // Detect slow connections
      monitorConnectionType: true,
    },
    // Configure keyboard plugin for better non-Latin (Tamil) input support
    Keyboard: {
      // Empty config to avoid TypeScript errors
    },
  },
  server: {
    // Optimize API requests for different network conditions
    androidScheme: 'https',
    // Enable proper caching mechanisms
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    // Change this to false to improve Tamil keyboard input
    captureInput: false,
    // Off for Play builds (start-up cost, and exposes the WebView to
    // chrome://inspect). Set true locally when debugging.
    webContentsDebuggingEnabled: false,
    // Android build configuration
    buildOptions: {
      keystorePath: 'C:/Users/viviliam/keys/viviliam-key.keystore',
      keystoreAlias: 'viviliam',
    },
  },
};

export default config;
