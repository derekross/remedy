import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Camera, MessageCircle, Package, Search, Settings, Sparkles, type LucideIcon } from 'lucide-react';

import { Disclaimer } from '@/components/remedy/brand/Disclaimer';
import { LiveDot } from '@/components/remedy/LiveDot';
import { InstallPrompt } from '@/components/remedy/InstallPrompt';
import { Logo } from '@/components/remedy/brand/Logo';
import { useKeyBackup } from '@/hooks/useKeyBackup';
import { LanguageSwitcher, useT, type Key } from '@/i18n';
import { cn } from '@/lib/utils';

const navItems: { to: string; labelKey: Key; icon: LucideIcon; primary?: boolean }[] = [
  { to: '/browse', labelKey: 'common.nav.browse', icon: Package },
  { to: '/need', labelKey: 'common.nav.need', icon: Search },
  { to: '/offer', labelKey: 'common.nav.share', icon: Camera, primary: true },
  { to: '/messages', labelKey: 'common.nav.messages', icon: MessageCircle },
];

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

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
          'relative inline-flex size-11 items-center justify-center rounded-full text-tint transition-colors hover:bg-tint-soft',
          focusRing,
          isActive && 'bg-tint-soft',
        )
      }
    >
      <Settings className="size-[22px]" />
      {atRisk && <span className="absolute top-2 end-2 size-2.5 rounded-full bg-caution-ink ring-2 ring-background" aria-hidden />}
    </NavLink>
  );
}

/** The assistant: Ask, plus cards and lessons. Lives in the top bar so the tab bar stays at five. */
function AssistantLink() {
  const { t } = useT();
  return (
    <NavLink
      to="/assistant"
      aria-label={t('common.nav.brain')}
      title={t('common.nav.brain')}
      className={({ isActive }) =>
        cn(
          'inline-flex size-11 items-center justify-center rounded-full text-tint transition-colors hover:bg-tint-soft',
          focusRing,
          isActive && 'bg-tint-soft',
        )
      }
    >
      <Sparkles className="size-[22px]" aria-hidden />
    </NavLink>
  );
}

/** Footer link to the live Impact page, on every app screen. */
function LiveLink({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <NavLink
      to="/impact"
      className={cn('inline-flex items-center gap-2 rounded-full py-1 text-[13px] font-semibold text-tint hover:underline', focusRing, className)}
    >
      <LiveDot className="size-2" />
      {t('common.liveLink')}
    </NavLink>
  );
}

export function RemedyLayout({ children }: { children: ReactNode }) {
  const { t } = useT();
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top bar: translucent, hairline below. Phones show the mark and Settings; each page gives its own large title. */}
      <header className="sticky top-0 z-20 bar-material hairline-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-12 max-w-3xl items-center gap-2 px-4 sm:h-14">
          <NavLink to="/browse" className={cn('rounded-lg py-1 pe-1', focusRing)} aria-label={t('common.nav.home')}>
            <Logo />
          </NavLink>
          {/* Wide screens: plain text tabs in the top bar. Phones use the tab bar below. */}
          <nav className="hidden flex-1 justify-center gap-1 sm:flex" aria-label={t('common.nav.main')}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-3.5 py-1.5 text-[15px] whitespace-nowrap transition-colors',
                    focusRing,
                    isActive ? 'bg-tint-soft font-semibold text-tint' : 'text-foreground hover:bg-fill',
                  )
                }
              >
                {t(item.labelKey)}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1 sm:ms-0">
            <AssistantLink />
            <LanguageSwitcher className="text-tint hover:bg-tint-soft hover:text-tint" />
            <SettingsLink />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 pt-5 pb-28 sm:pt-8 sm:pb-10">
        {children}
        {/* Phones: the disclaimer closes every page, above the tab bar. */}
        <div className="mt-10 flex flex-col items-start gap-2 px-4 sm:hidden">
          <Disclaimer />
          <LiveLink />
        </div>
      </main>

      <footer className="hidden hairline-t sm:block">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4">
          <Disclaimer />
          <LiveLink />
        </div>
      </footer>

      <InstallPrompt />

      {/* Phones: iOS tab bar. Translucent, icons with small labels, the active tab in the accent. */}
      <div className="fixed inset-x-0 bottom-0 z-20 bar-material hairline-t pb-[env(safe-area-inset-bottom)] sm:hidden">
        <nav className="grid grid-cols-4" aria-label={t('common.nav.main')}>
          {navItems.map(({ to, labelKey, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  'flex min-h-[50px] flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-[11px] leading-tight font-medium transition-colors focus-visible:outline-none focus-visible:bg-fill',
                  isActive ? 'text-tint' : 'text-muted-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="size-6" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
                  {t(labelKey)}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
