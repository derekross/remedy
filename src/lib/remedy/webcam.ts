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

const HD = { width: { ideal: 1920 }, height: { ideal: 1080 } };

/**
 * Opens the camera for a box photo. A chosen device opens exactly that one. Otherwise the
 * rear camera is REQUIRED (facingMode exact), because a plain 'environment' is only a
 * preference and some phones and browsers then open the selfie camera. Only if no rear
 * camera exists (laptops, desktops) does it fall back to whatever camera there is.
 * A denied permission is never retried.
 */
export async function openCamera(
  deviceId?: string,
  getUserMedia: (c: MediaStreamConstraints) => Promise<MediaStream> = (c) => navigator.mediaDevices.getUserMedia(c),
): Promise<MediaStream> {
  if (deviceId) return getUserMedia({ video: { deviceId: { exact: deviceId }, ...HD }, audio: false });
  try {
    return await getUserMedia({ video: { facingMode: { exact: 'environment' }, ...HD }, audio: false });
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name !== 'OverconstrainedError' && name !== 'NotFoundError' && name !== 'ConstraintNotSatisfiedError') throw e;
    return getUserMedia({ video: { facingMode: 'environment', ...HD }, audio: false });
  }
}

/** The camera after `currentId` in the list (wrapping), so "Switch camera" always changes camera. */
export function nextCameraId(devices: { deviceId: string }[], currentId: string | undefined): string | undefined {
  if (devices.length < 2) return undefined;
  const i = devices.findIndex((d) => d.deviceId === currentId);
  return devices[(i + 1) % devices.length].deviceId;
}
