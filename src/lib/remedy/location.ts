/** Why "use my location" failed: the person (or the site) blocked it, or the device couldn't get a fix. */
export type LocateError = 'denied' | 'unavailable';

/** The device's rough position. It never leaves the device: callers snap it to an area. */
export function locate(geolocation: Geolocation | undefined = typeof navigator === 'undefined' ? undefined : navigator.geolocation): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!geolocation) return reject('unavailable' satisfies LocateError);
    geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      // PERMISSION_DENIED (1) covers both a "Block" tap and a site Permissions-Policy that forbids it.
      (err) => reject((err.code === 1 ? 'denied' : 'unavailable') satisfies LocateError),
      // Coarse and cached is plenty for picking a city, and is fast indoors.
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  });
}
