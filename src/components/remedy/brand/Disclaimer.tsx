import { useT } from '@/i18n';
import { cn } from '@/lib/utils';

/** "Not medical advice. Ask a pharmacist." in the current language. Shown on every screen. */
export function Disclaimer({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <div className={cn('text-[13px] text-muted-foreground', className)}>
      <p>{t('common.disclaimer')}</p>
    </div>
  );
}
