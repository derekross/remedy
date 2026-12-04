import { useEffect, useId, useState } from 'react';
import { Loader2, LocateFixed, MapPin, Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n/useT';
import { AREAS, placeArea, sameArea, type Area } from '@/lib/remedy/areas';
import { searchPlaces, type PlaceResult } from '@/lib/remedy/checker';
import { cn } from '@/lib/utils';

interface AreaPickerProps {
  value: Area | undefined;
  onChange: (area: Area) => void;
  /** Accessible name for the group (the visible label's id). */
  labelledBy?: string;
  /** Shows "Use my approximate area" when given. */
  onUseLocation?: () => void;
  locating?: boolean;
  useLocationLabel?: string;
}

/**
 * "Choose your area": the preset areas as quick picks, plus a search for any town or
 * neighbourhood (OpenStreetMap, through the checker, so OSM never sees who searched).
 * Whatever is picked, a listing publishes only its name and a ~20 km geohash cell.
 */
export function AreaPicker({ value, onChange, labelledBy, onUseLocation, locating, useLocationLabel }: AreaPickerProps) {
  const { t, pick, lang } = useT();
  const { user } = useCurrentUser();
  const inputId = useId();
  const [query, setQuery] = useState('');
  /** The last answered search; what shows is derived from it, so nothing is reset inside the effect. */
  const [found, setFound] = useState<{ q: string; places: PlaceResult[] | null }>();
  const q = query.trim();
  const active = Boolean(user) && q.length >= 2;
  const answered = active && found?.q === q ? found : undefined;
  const searching = active && !answered;
  const results = answered?.places ?? null;
  const failed = Boolean(answered && answered.places === null);

  // Debounced search: 400 ms after typing stops, at least 2 characters.
  useEffect(() => {
    if (!user || q.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      searchPlaces(user.signer, q, lang)
        .then((places) => { if (live) setFound({ q, places }); })
        .catch(() => { if (live) setFound({ q, places: null }); });
    }, 400);
    return () => { live = false; clearTimeout(timer); };
  }, [q, user, lang]);

  const isPreset = value && AREAS.some((a) => sameArea(a, value));
  const chip = (area: Area, key: string, text: string) => {
    const selected = sameArea(area, value);
    return (
      <button
        key={key}
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={() => onChange(area)}
        className={cn(
          'rounded-full px-3.5 py-2 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          selected ? 'bg-foreground text-background' : 'bg-card shadow-sm ring-1 ring-black/[0.06]',
        )}
      >
        <span dir="auto">{text}</span>
      </button>
    );
  };

  const choose = (p: PlaceResult) => {
    onChange(placeArea(p));
    setQuery('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex flex-1 flex-wrap gap-2" role="radiogroup" aria-labelledby={labelledBy}>
          {AREAS.map((a) => chip(a, a.name, pick({ en: a.name, ar: a.nameAr, fr: a.nameFr })))}
          {value && !isPreset && chip(value, `custom:${value.name}`, value.name)}
        </div>
        {onUseLocation && (
          <Button type="button" variant="outline" onClick={onUseLocation} disabled={locating}>
            {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
            {useLocationLabel}
          </Button>
        )}
      </div>

      {user ? (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id={inputId}
              type="search"
              dir="auto"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('common.areaSearch.placeholder')}
              aria-label={t('common.areaSearch.placeholder')}
              maxLength={80}
              autoComplete="off"
              className="ps-9"
            />
          </div>
          <div aria-live="polite">
            {searching && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden /> {t('common.areaSearch.searching')}
              </p>
            )}
            {!searching && failed && <p className="text-sm text-muted-foreground">{t('common.areaSearch.failed')}</p>}
            {!searching && results?.length === 0 && <p className="text-sm text-muted-foreground">{t('common.areaSearch.empty')}</p>}
            {!searching && results && results.length > 0 && (
              <ul className="overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-black/[0.06] divide-y divide-border">
                {results.map((p) => (
                  <li key={`${p.name}:${p.lat}:${p.lon}`}>
                    <button
                      type="button"
                      onClick={() => choose(p)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    >
                      <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0">
                        <span className="block font-semibold" dir="auto">{p.name}</span>
                        <span className="block truncate text-sm text-muted-foreground" dir="auto">{p.label}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{t('common.areaSearch.privacy')}</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('common.areaSearch.signIn')}</p>
      )}
    </div>
  );
}
