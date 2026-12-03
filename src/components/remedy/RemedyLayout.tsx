import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Camera, MessageCircle, Package, Search, Settings, ShieldCheck, type LucideIcon } from 'lucide-react';

import { Disclaimer } from '@/components/remedy/brand/Disclaimer';
import { Logo } from '@/components/remedy/brand/Logo';
import { useKeyBackup } from '@/hooks/useKeyBackup';
import { LanguageSwitcher, useT, type Key } from '@/i18n';
import { cn } from '@/lib/utils';

const navItems: { to: string; labelKey: Key; icon: LucideIcon; primary?: boolean }[] = [
  { to: '/', labelKey: 'common.nav.browse', icon: Package },
  { to: '/need', labelKey: 'common.nav.need', icon: Search },
  { to: '/offer', labelKey: 'common.nav.share', icon: Camera, primary: true },
  { to: '/messages', labelKey: 'common.nav.messages', icon: MessageCircle },
  { to: '/trust', labelKey: 'common.nav.trust', icon: ShieldCheck },
];

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-band-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-band';

/** Settings, with a dot while the account has no backup. */
function SettingsLink() {
  const { atRisk } = useKeyBackup();
  const { t } = useT();
  return (
    <NavLink
      to="/settings"
      aria-label={atRisk ? t('common.nav.settingsAtRisk') : t('common.nav.settings')}
      title={atRisk ? t('common.nav.backUpKey') : t('common.nav.settings')}
      className={({ isActive }) =>
        cn(
          'relative inline-flex size-11 items-center justify-center rounded-md transition-colors',
          focusRing,
          isActive ? 'bg-band-foreground text-band' : 'text-band-foreground hover:bg-band-foreground/15',
        )
      }
    >
      <Settings className="size-5" />
      {atRisk && <span className="absolute top-1.5 end-1.5 size-3 rounded-full bg-blush ring-2 ring-band" aria-hidden />}
    </NavLink>
  );
}

export function RemedyLayout({ children }: { children: ReactNode }) {
  const { t } = useT();
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 bg-band text-band-foreground">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-2">
          <NavLink to="/" className={cn('rounded-md py-1 pe-1', focusRing)} aria-label={t('common.nav.home')}>
            <Logo tile />
          </NavLink>
          {/* Wide screens: tabs in the header band. Phones use the bottom bar below. */}
          <nav className="hidden flex-1 gap-1 sm:flex" aria-label={t('common.nav.main')}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 text-[15px] font-medium whitespace-nowrap transition-colors',
                    focusRing,
                    isActive ? 'bg-band-foreground text-band' : 'text-band-foreground hover:bg-band-foreground/15',
                  )
                }
              >
                {t(item.labelKey)}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1">
            <LanguageSwitcher className="text-band-foreground hover:bg-band-foreground/15 hover:text-band-foreground" />
            <SettingsLink />
          </div>
        </div>
        <div className="carton-stripe bg-background" aria-hidden />
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 pt-6 pb-28 sm:pb-10">
        {children}
        {/* Phones: the disclaimer closes every page, above the tab bar. */}
        <Disclaimer className="mt-10 border-t-[1.5px] border-ink pt-3 sm:hidden" />
      </main>

      <footer className="hidden border-t-[1.5px] border-ink sm:block">
        <Disclaimer className="mx-auto max-w-3xl px-4 py-4" />
      </footer>

      {/* Phones: thumb-reach tab bar with Share as the raised centre action. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t-[1.5px] border-ink bg-background pb-[env(safe-area-inset-bottom)] sm:hidden">
        <nav className="flex items-start justify-around px-1" aria-label={t('common.nav.main')}>
          {navItems.map(({ to, labelKey, icon: Icon, primary }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  'flex min-w-[60px] flex-col items-center gap-0.5 rounded-md pt-1.5 pb-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive ? 'text-band-ink font-semibold' : 'text-muted-foreground',
                )
              }
            >
              {({ isActive }) =>
                primary ? (
                  <>
                    <span
                      className={cn(
                        '-mt-5 flex size-[52px] items-center justify-center rounded-md bg-band text-band-foreground shadow-[0_0_0_4px_var(--background)]',
                        isActive && 'ring-2 ring-ink ring-offset-2 ring-offset-background',
                      )}
                    >
                      <Icon className="size-6" aria-hidden />
                    </span>
                    {t(labelKey)}
                  </>
                ) : (
                  <>
                    <Icon className="size-6" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
                    {t(labelKey)}
                  </>
                )
              }
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
