import { useEffect, useId, useMemo, useState } from 'react';
import { NSecSigner } from '@nostrify/nostrify';
import { generateSecretKey } from 'nostr-tools';
import { Loader2, Pill, Search, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';
import { resolveMedicine, searchMedicines, type MedicineChoice } from '@/lib/remedy/checker';

/** Up to three strengths of a brand, for the result line ("5mg/12.5mg · 5mg/25mg"). */
const strengthsLine = (m: MedicineChoice) => {
  const s = [...new Set(m.products.map((p) => p.strength).filter(Boolean))];
  return s.slice(0, 3).join(' · ') + (s.length > 3 ? ' …' : '');
};

/**
 * "Which medicine?" for the Need form: type a brand and pick it from Lebanon's
 * Ministry of Health list (searched on the checker, which holds the list from
 * Marcel's brain and never logs the query). Needs are posted without an account,
 * so a logged-out person signs the search with a one-off key.
 */
export function MedicinePicker({ value, onChange, labelledBy }: { value: MedicineChoice | undefined; onChange: (m: MedicineChoice | undefined) => void; labelledBy?: string }) {
  const { t, pick } = useT();
  const { user } = useCurrentUser();
  const oneOff = useMemo(() => new NSecSigner(generateSecretKey()), []);
  const signer = user?.signer ?? oneOff;
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ q: string; medicines: MedicineChoice[] | null }>();
  const q = query.trim();
  const active = q.length >= 2;
  const answered = active && found?.q === q ? found : undefined;
  const searching = active && !answered;
  const results = answered?.medicines ?? null;
  const failed = Boolean(answered && answered.medicines === null);

  // Debounced search: 300 ms after typing stops, at least 2 characters.
  useEffect(() => {
    if (q.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      searchMedicines(signer, q)
        .then((medicines) => { if (live) setFound({ q, medicines }); })
        .catch(() => { if (live) setFound({ q, medicines: null }); });
    }, 300);
    return () => { live = false; clearTimeout(timer); };
  }, [q, signer]);

  const name = (m: MedicineChoice) => pick({ en: m.nameEn, ar: m.nameAr, fr: m.nameFr });
  /** The brand being resolved, and why the last pick was refused. */
  const [resolving, setResolving] = useState<string>();
  const [refusal, setRefusal] = useState<string>();

  // Picking a brand asks the checker for its active ingredients: controlled medicines are refused there.
  const choose = async (m: MedicineChoice) => {
    // A generic pick is already resolved (ingredients known, controlled ones never offered).
    if (m.generic) {
      onChange(m);
      setQuery('');
      return;
    }
    setResolving(m.brandKey);
    setRefusal(undefined);
    try {
      const r = await resolveMedicine(signer, m.brand);
      if (r.found) {
        onChange(r);
        setQuery('');
      } else {
        setRefusal(r.reason === 'controlled' ? t('need.photo.controlled') : r.reason === 'unavailable' ? t('need.photo.unavailable') : r.reason === 'no_ingredient' ? t('need.photo.noIngredient') : t('need.medicineSearch.empty'));
      }
    } catch {
      setRefusal(t('need.medicineSearch.failed'));
    } finally {
      setResolving(undefined);
    }
  };

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm ring-1 ring-black/[0.06]" aria-labelledby={labelledBy}>
        <Pill className="size-5 shrink-0 text-tint" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold" dir="auto">{value.generic ? name(value) : value.brand}</p>
          {value.generic
            ? <p className="truncate text-sm text-muted-foreground" dir="auto">{t('need.medicineSearch.anyBrand')}{value.tier ? ` · ${t(value.tier === 'otc' ? 'common.tier.otc' : 'common.tier.rx')}` : ''}</p>
            : name(value).toLowerCase() !== value.brand.toLowerCase() && <p className="truncate text-sm text-muted-foreground" dir="auto">{name(value)}{value.tier ? ` · ${t(value.tier === 'otc' ? 'common.tier.otc' : 'common.tier.rx')}` : ''}</p>}
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => { onChange(undefined); setQuery(''); }}>
          <X className="size-4" aria-hidden /> {t('need.medicineSearch.change')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          id={inputId}
          type="search"
          dir="auto"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('need.medicineSearch.placeholder')}
          aria-label={t('need.medicineSearch.placeholder')}
          maxLength={60}
          autoComplete="off"
          className="ps-9"
        />
      </div>
      <div aria-live="polite">
        {searching && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {t('need.medicineSearch.searching')}
          </p>
        )}
        {refusal && <p className="text-sm font-medium text-destructive">{refusal}</p>}
        {!searching && failed && <p className="text-sm text-muted-foreground">{t('need.medicineSearch.failed')}</p>}
        {!searching && results?.length === 0 && <p className="text-sm text-muted-foreground">{t('need.medicineSearch.empty')}</p>}
        {!searching && results && results.length > 0 && (
          <ul className="max-h-80 overflow-y-auto rounded-2xl bg-card shadow-sm ring-1 ring-black/[0.06] divide-y divide-border">
            {results.map((m) => (
              <li key={m.generic ? `inn:${m.ingredient}` : m.brandKey}>
                <button
                  type="button"
                  onClick={() => void choose(m)}
                  disabled={Boolean(resolving)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                >
                  {!m.generic && resolving === m.brandKey
                    ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
                    : <Pill className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
                  <span className="min-w-0">
                    <span className="block font-semibold" dir="auto">{m.generic ? name(m) : m.brand}</span>
                    <span className="block truncate text-sm text-muted-foreground" dir="auto">
                      {m.generic ? `${t('need.medicineSearch.anyBrand')}${m.tier ? ` · ${t(m.tier === 'otc' ? 'common.tier.otc' : 'common.tier.rx')}` : ''}` : <span dir="ltr">{strengthsLine(m)}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
