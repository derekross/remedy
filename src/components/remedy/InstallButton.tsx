import { Download } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';
import { useInstallState } from '@/hooks/useInstallState';
import { promptInstall } from '@/lib/remedy/pwa';
import { cn } from '@/lib/utils';

/** "Install app": the browser's install dialog, or the iPhone steps. Hidden when installed. */
export function InstallButton({ className }: { className?: string }) {
  const { t } = useT();
  const state = useInstallState();
  if (state === 'prompt') {
    return (
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={() => void promptInstall()}
        className={cn('h-12 rounded-full px-6 text-[17px] font-semibold', className)}
      >
        <Download className="size-5" aria-hidden />
        {t('common.install.button')}
      </Button>
    );
  }
  if (state === 'ios') {
    return <p className={cn('text-sm text-muted-foreground', className)}>{t('common.install.ios')}</p>;
  }
  return null;
}
