import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Cross, Settings } from 'lucide-react';

import { useKeyBackup } from '@/hooks/useKeyBackup';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/', label: 'Browse', labelAr: 'تصفح' },
  { to: '/need', label: 'Need', labelAr: 'أحتاج دواء' },
  { to: '/offer', label: 'Share', labelAr: 'شارك دواء' },
  { to: '/messages', label: 'Messages', labelAr: 'الرسائل' },
  { to: '/trust', label: 'Trust', labelAr: 'الثقة' },
];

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
          'relative inline-flex size-10 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isActive ? 'bg-teal-700 text-white' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )
      }
    >
      <Settings className="size-5" />
      {atRisk && <span className="absolute top-1.5 end-1.5 size-2.5 rounded-full bg-amber-500 ring-2 ring-card" aria-hidden />}
    </NavLink>
  );
}

export function RemedyLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b bg-card/80 backdrop-blur supports-[backdrop-filter]:bg-card/60 sticky top-0 z-10">
        <div className="mx-auto max-w-3xl px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <NavLink to="/" className="flex items-center gap-2 font-bold text-xl shrink-0">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-teal-700 text-white" aria-hidden>
              <Cross className="size-5" />
            </span>
            Remedy
          </NavLink>
          <nav className="order-last w-full sm:order-none sm:w-auto flex gap-1" aria-label="Main">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  cn(
                    // Keep all five navigation links within the required 360px mobile layout.
                    'flex-1 sm:flex-none text-center rounded-lg px-2 sm:px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isActive ? 'bg-teal-700 text-white' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto">
            <SettingsLink />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-6">{children}</main>

      <footer className="border-t py-4 text-center text-sm text-muted-foreground space-y-1">
        <p>Not medical advice. Ask a pharmacist.</p>
        <p lang="ar" dir="rtl">ليست نصيحة طبية. اسأل الصيدلي.</p>
      </footer>
    </div>
  );
}
