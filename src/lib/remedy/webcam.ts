/**
 * Laptops and desktops ignore `<input capture>` and open a file picker, so they
 * get a live camera instead. Phones and tablets keep the native camera.
 *
 * Detected from the browser's own "mobile" signal rather than CSS pointer
 * queries, so touchscreen laptops still get the webcam. Browser dev tools'
 * device mode counts as mobile (native camera, which a desktop shows as a file
 * picker): turn device mode off to test the webcam.
 */
export function isMobileDevice(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> & { userAgentData?: { mobile?: boolean } } = navigator): boolean {
  if (typeof nav.userAgentData?.mobile === 'boolean') return nav.userAgentData.mobile;
  // iPadOS reports a Mac user agent, so also treat "Mac with a touchscreen" as mobile.
  return /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
}

/** A live camera works here (camera API and a secure page), on any device. */
export function hasLiveCamera(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;
}

/** Laptops: the photo tile opens the live camera instead of a file picker. */
export function canUseWebcam(): boolean {
  return typeof navigator !== 'undefined'
    && Boolean(navigator.mediaDevices?.getUserMedia)
    && window.isSecureContext
    && !isMobileDevice();
}
