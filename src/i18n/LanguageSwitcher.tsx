import { Check, Globe } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

import { LANGUAGES, type Lang } from './core';
import { useT } from './useT';

/** Globe button with English / العربية / Français and "Automatic". Each name is shown in its own language. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, lang, choice, setLanguage } = useT();
  const options: (Lang | 'auto')[] = ['auto', 'en', 'ar', 'fr'];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className={cn('gap-1.5', className)} aria-label={t('common.language.choose')}>
          <Globe className="size-5" aria-hidden />
          <span className="uppercase text-xs font-semibold">{lang}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('common.language.label')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((o) => (
          <DropdownMenuItem key={o} onSelect={() => setLanguage(o)} className="justify-between gap-6">
            {o === 'auto' ? (
              <span>{t('common.language.auto')}</span>
            ) : (
              <span lang={o} dir={LANGUAGES[o].dir}>{LANGUAGES[o].name}</span>
            )}
            {choice === o && <Check className="size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
