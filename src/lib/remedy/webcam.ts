/**
 * Laptops and desktops ignore `<input capture>` and open a file picker, so they
 * get a live camera instead. Phones (coarse pointer) keep the native camera.
 */
export function canUseWebcam(): boolean {
  return typeof navigator !== 'undefined'
    && Boolean(navigator.mediaDevices?.getUserMedia)
    && window.isSecureContext
    && window.matchMedia('(pointer: fine)').matches;
}
