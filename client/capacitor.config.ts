import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Career Bridge native shell (Android).
 * The web build is bundled into the APK; API calls go to VITE_API_BASE_URL (see client/.env.android).
 *
 * DEV/TEST ONLY: cleartext + mixed content let the APK reach a plain-http backend on your LAN
 * (e.g. http://192.168.1.19:8080). For a production release, serve the API over HTTPS and set both to false.
 */
const config: CapacitorConfig = {
  appId: 'io.careerbridge.app',
  appName: 'Career Bridge',
  webDir: 'dist',
  server: {
    // DEV/TEST: serve the bundled app from http://localhost so calls to a plain-http LAN backend are not blocked
    // as "mixed content" (Android 16 WebView blocks them from an https page even with allowMixedContent).
    // http://localhost is still a secure context in Chromium. For production use an HTTPS backend and 'https'.
    androidScheme: 'http',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#FFFFFF',
      showSpinner: false,
    },
  },
};

export default config;
