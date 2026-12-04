import { useState } from 'react';
import { NSecSigner } from '@nostrify/nostrify';
import { generateSecretKey } from 'nostr-tools';

import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n/useT';
import { lookupPoint, nearbyPreset, placeArea, type Area } from '@/lib/remedy/areas';
import { locateTown } from '@/lib/remedy/checker';
import { locate } from '@/lib/remedy/location';

/** Why "Use my location" found no area: blocked, no fix, or no town for this spot. */
export type LocateAreaError = 'denied' | 'unavailable' | 'no_town';

/**
 * "Use my location" → the person's real town, anywhere in the world.
 * The precise position stays on this device: only a point rounded to ~5 km
 * is sent (signed, through Remedy's server, so OpenStreetMap never sees the person).
 * A preset area is used only when it's genuinely close; never "nearest of ten cities".
 */
export function useLocateArea() {
  const { user } = useCurrentUser();
  const { lang } = useT();
  const [locating, setLocating] = useState(false);

  const locateArea = async (): Promise<Area> => {
    setLocating(true);
    try {
      const pos = await locate();
      const centre = lookupPoint(pos.lat, pos.lon);
      // In one of Remedy's preset cities: use it (translated names, no lookup needed).
      const inPreset = nearbyPreset(pos.lat, pos.lon, 15);
      if (inPreset) return inPreset;
      const preset = nearbyPreset(centre.lat, centre.lon);
      try {
        const signer = user?.signer ?? new NSecSigner(generateSecretKey());
        const town = await locateTown(signer, centre.lat, centre.lon, lang);
        if (town) return placeArea(town);
      } catch {
        /* server down: fall back to a nearby preset below */
      }
      if (preset) return preset;
      throw 'no_town' satisfies LocateAreaError;
    } finally {
      setLocating(false);
    }
  };

  return { locateArea, locating };
}
