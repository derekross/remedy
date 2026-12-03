import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Camera, MessageCircle, Package, Search, Settings, ShieldCheck, type LucideIcon } from 'lucide-react';

import { Disclaimer } from '@/components/remedy/brand/Disclaimer';
import { Logo } from '@/components/remedy/brand/Logo';
import { useKeyBackup } from '@/hooks/useKeyBackup';
import { cn } from '@/lib/utils';

const navItems: { to: string; label: string; labelAr: string; icon: LucideIcon; primary?: boolean }[] = [
  { to: '/', label: 'Browse', labelAr: 'تصفح', icon: Package },
  { to: '/need', label: 'Need', labelAr: 'أحتاج دواء', icon: Search },
  { to: '/offer', label: 'Share', labelAr: 'شارك دواء', icon: Camera, primary: true },
  { to: '/messages', label: 'Messages', labelAr: 'الرسائل', icon: MessageCircle },
  { to: '/trust', label: 'Trust', labelAr: 'الثقة', icon: ShieldCheck },
];

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** Settings, with a dot while the account has no backup. */
function SettingsLink() {
  const { atRisk } = useKeyBackup();
  return (
    <NavLink
      to="/settings"
      aria-label={atRisk ? 'Settings: your key is not backed up' : 'Settings'}
      title={atRisk ? 'Back up your key' : 'Settings'}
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

export function RemedyLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top bar: translucent, hairline below. Phones show the mark and Settings; each page gives its own large title. */}
      <header className="sticky top-0 z-20 bar-material hairline-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-12 max-w-3xl items-center gap-2 px-4 sm:h-14">
          <NavLink to="/" className={cn('rounded-lg py-1 pe-1', focusRing)} aria-label="Remedy, browse medicine">
            <Logo />
          </NavLink>
          {/* Wide screens: plain text tabs in the top bar. Phones use the tab bar below. */}
          <nav className="hidden flex-1 justify-center gap-1 sm:flex" aria-label="Main">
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
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1 sm:ms-0">
            {/* language switcher goes here */}
            <SettingsLink />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 pt-5 pb-28 sm:pt-8 sm:pb-10">
        {children}
        {/* Phones: the disclaimer closes every page, above the tab bar. */}
        <Disclaimer className="mt-10 px-4 sm:hidden" />
      </main>

      <footer className="hidden hairline-t sm:block">
        <Disclaimer className="mx-auto max-w-3xl px-4 py-4" />
      </footer>

      {/* Phones: iOS tab bar. Translucent, icons with small labels, the active tab in the accent. */}
      <div className="fixed inset-x-0 bottom-0 z-20 bar-material hairline-t pb-[env(safe-area-inset-bottom)] sm:hidden">
        <nav className="grid grid-cols-5" aria-label="Main">
          {navItems.map(({ to, label, icon: Icon }) => (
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
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
