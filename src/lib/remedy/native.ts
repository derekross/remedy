import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** True inside the Android app (Capacitor), false in a browser or installed PWA. */
export const isNativeApp = Capacitor.isNativePlatform();

/**
 * Android app only: the hardware back button goes back a screen, and closes the app
 * only from the first screen (Capacitor's default closes it from anywhere).
 */
export function setupNativeApp() {
  if (!isNativeApp) return;
  void NativeApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void NativeApp.exitApp();
  });
}
