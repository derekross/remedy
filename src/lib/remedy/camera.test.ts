import { describe, expect, it, vi } from 'vitest';

import { nextCameraId, openCamera } from './webcam';

const stream = {} as MediaStream;
const err = (name: string) => Object.assign(new Error(name), { name });

describe('openCamera', () => {
  it('requires the rear camera first', async () => {
    const gum = vi.fn().mockResolvedValue(stream);
    await openCamera(undefined, gum);
    expect(gum).toHaveBeenCalledTimes(1);
    expect(gum.mock.calls[0][0].video.facingMode).toEqual({ exact: 'environment' });
  });

  it('falls back to any camera only when there is no rear camera (laptops)', async () => {
    const gum = vi.fn().mockRejectedValueOnce(err('OverconstrainedError')).mockResolvedValue(stream);
    await expect(openCamera(undefined, gum)).resolves.toBe(stream);
    expect(gum.mock.calls[1][0].video.facingMode).toBe('environment');
  });

  it('never retries a denied permission', async () => {
    const gum = vi.fn().mockRejectedValue(err('NotAllowedError'));
    await expect(openCamera(undefined, gum)).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(gum).toHaveBeenCalledTimes(1);
  });

  it('opens exactly the chosen camera', async () => {
    const gum = vi.fn().mockResolvedValue(stream);
    await openCamera('front-id', gum);
    expect(gum.mock.calls[0][0].video.deviceId).toEqual({ exact: 'front-id' });
  });
});

describe('nextCameraId', () => {
  const devices = [{ deviceId: 'front' }, { deviceId: 'back' }, { deviceId: 'wide' }];
  it('moves to a different camera than the one streaming', () => {
    expect(nextCameraId(devices, 'back')).toBe('wide');
    expect(nextCameraId(devices, 'wide')).toBe('front');
    expect(nextCameraId(devices, undefined)).toBe('front');
  });
  it('does nothing with one camera', () => {
    expect(nextCameraId([{ deviceId: 'only' }], 'only')).toBeUndefined();
  });
});
