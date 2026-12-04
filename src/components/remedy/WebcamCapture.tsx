import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, SwitchCamera } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useT } from '@/i18n';
import { nextCameraId, openCamera } from '@/lib/remedy/webcam';

export function WebcamCapture({ open, onOpenChange, title, onCapture }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  onCapture: (file: File) => void;
}) {
  const { t } = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('offer.camera.help')}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so every opening starts a fresh camera and closing stops it. */}
        {open && <CameraView onCapture={(f) => { onCapture(f); onOpenChange(false); }} />}
      </DialogContent>
    </Dialog>
  );
}

function CameraView({ onCapture }: { onCapture: (file: File) => void }) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  // The camera to open: undefined = the rear camera; set by "Switch camera".
  const [chosenId, setChosenId] = useState<string | undefined>();
  // The camera actually streaming, so Switch always moves to a different one.
  const [currentId, setCurrentId] = useState<string | undefined>();

  useEffect(() => {
    let cancelled = false;
    let current: MediaStream | null = null;
    openCamera(chosenId)
      .then(async (s) => {
        if (cancelled) { s.getTracks().forEach((tr) => tr.stop()); return; }
        current = s;
        setStream(s);
        setCurrentId(s.getVideoTracks()[0]?.getSettings().deviceId);
        // Labels and the full list are only available after permission is granted.
        const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
        if (!cancelled && all.length !== devices.length) setDevices(all);
      })
      .catch((e: DOMException) => {
        if (!cancelled) setError(e.name === 'NotAllowedError' ? t('offer.camera.denied') : t('offer.camera.unavailable'));
      });
    return () => {
      cancelled = true;
      current?.getTracks().forEach((tr) => tr.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenId]);

  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  const take = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')!.drawImage(v, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], 'camera.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  };

  return (
    <>
        <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-md bg-black">
          {error ? (
            <p role="alert" className="p-6 text-center text-sm text-white">{error}</p>
          ) : (
            <>
              {!stream && <Loader2 className="size-8 animate-spin text-white" aria-hidden />}
              <video ref={video} autoPlay playsInline muted className="absolute inset-0 size-full object-contain" />
            </>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {devices.length > 1 ? (
            <Button type="button" variant="outline" onClick={() => setChosenId(nextCameraId(devices, currentId))}>
              <SwitchCamera className="size-4" aria-hidden /> {t('offer.camera.switch')}
            </Button>
          ) : <span />}
          <Button type="button" onClick={take} disabled={!stream}>
            <Camera className="size-4" aria-hidden /> {t('offer.camera.take')}
          </Button>
        </DialogFooter>
    </>
  );
}
