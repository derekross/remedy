import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android app shell for Remedy. The web build in dist/ runs inside the app; the AI
 * checker is reached at its absolute URL (VITE_REMEDY_CHECKER_URL), and the app's
 * origin is https://localhost, which the checker must allow (CHECKER_ALLOWED_ORIGINS).
 */
const config: CapacitorConfig = {
  appId: 'net.rxemedy.app',
  appName: 'Remedy',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
