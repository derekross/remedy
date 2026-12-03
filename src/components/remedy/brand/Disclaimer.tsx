import { cn } from '@/lib/utils';

/** "Not medical advice. Ask a pharmacist." in English and Arabic. Shown on every screen. */
export function Disclaimer({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-[13px] text-muted-foreground', className)}>
      <p>Not medical advice. Ask a pharmacist.</p>
      <p lang="ar" dir="rtl">ليست نصيحة طبية. اسأل الصيدلي.</p>
    </div>
  );
}
