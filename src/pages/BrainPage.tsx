import { useMemo, useState, type FormEvent } from 'react';
import { useSeoMeta } from '@unhead/react';
import { BookOpen, Brain, FileText, Landmark, Library, Loader2, Package, ShieldAlert, Sparkles } from 'lucide-react';

import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { ListIcon, ListRow, ListSection } from '@/components/remedy/brand/List';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLessons, usePublishLesson } from '@/hooks/useLessons';
import { useNeeds, useOffers } from '@/hooks/useRemedyListings';
import { useToast } from '@/hooks/useToast';
import { useTrust } from '@/hooks/useTrust';
import { useT } from '@/i18n';
import { buildSources, LIMITS, parseAnswer, type BrainAnswer, type BrainSource } from '@/lib/remedy/brain';
import { askBrain } from '@/lib/remedy/checker';
import { CHECKER_PUBKEYS } from '@/lib/remedy/constants';
import { SEED_CARDS } from '@/lib/remedy/medicineCards';
import { cn } from '@/lib/utils';

const ANY = '__any__';
const SOURCE_ICON = { card: Package, lesson: BookOpen, stock: FileText, brain: Library, registry: Landmark } as const;

/** The answer, with each citation shown as a small numbered chip pointing at its source below. */
function AnswerView({ result, sources }: { result: BrainAnswer; sources: BrainSource[] }) {
  const { t } = useT();
  const known = new Set(sources.map((s) => s.id));
  const cited = sources.filter((s) => result.citations.includes(s.id));
  const number = (id: string) => cited.findIndex((s) => s.id === id) + 1;
  const parts = result.status === 'answered' ? parseAnswer(result.answer, known) : [{ kind: 'text' as const, text: result.answer }];
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="rounded-[var(--radius)] bg-card text-card-foreground p-4 space-y-3" aria-live="polite">
      <div className="flex items-center gap-2 type-footnote font-semibold text-muted-foreground">
        {result.status === 'refused' ? <ShieldAlert className="size-4 text-caution-ink" aria-hidden /> : <Sparkles className="size-4 text-tint" aria-hidden />}
        {result.status === 'refused' ? t('brain.answer.refused') : result.status === 'not_found' ? t('brain.answer.notFound') : t('brain.answer.heading')}
      </div>
      <p className="text-[17px] leading-relaxed">
        {parts.map((p, i) =>
          p.kind === 'text' ? (
            <span key={i}>{p.text}</span>
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => setOpen(open === p.id ? null : p.id)}
              className="mx-0.5 inline-flex min-w-6 items-center justify-center rounded-full bg-tint-soft px-1.5 align-super text-[11px] font-bold text-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`${t('brain.answer.sources')} ${number(p.id)}`}
              aria-expanded={open === p.id}
            >
              {number(p.id)}
            </button>
          ),
        )}
      </p>
      {cited.length > 0 && (
        <ol className="space-y-2 border-t border-separator pt-3">
          {cited.map((s, i) => {
            const Icon = SOURCE_ICON[s.type];
            return (
              <li key={s.id} className={cn('rounded-lg p-2 transition-colors', open === s.id && 'bg-tint-soft')}>
                <button type="button" className="flex w-full items-start gap-2 text-start" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-tint-soft text-[11px] font-bold text-tint">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 type-footnote text-muted-foreground">
                      <Icon className="size-3.5" aria-hidden /> {t(`brain.source.${s.type}`)}
                    </span>
                    <span className="block font-medium">{s.title}</span>
                    {open === s.id && <span className="mt-1 block type-subhead text-muted-foreground" dir="auto">{s.text}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function WriteLesson() {
  const { t, pick } = useT();
  const { toast } = useToast();
  const publish = usePublishLesson();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [ingredient, setIngredient] = useState(ANY);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    publish.mutate(
      { title, text, ingredient: ingredient === ANY ? undefined : ingredient },
      {
        onSuccess: () => { setTitle(''); setText(''); setIngredient(ANY); toast({ title: t('brain.lessons.published') }); },
        onError: (err) => toast({ title: t('brain.lessons.failed'), description: err.message, variant: 'destructive' }),
      },
    );
  };

  return (
    <form onSubmit={submit} className="rounded-[var(--radius)] bg-card text-card-foreground space-y-3 p-4">
      <h3 className="type-headline">{t('brain.lessons.write')}</h3>
      <div className="space-y-1.5">
        <Label htmlFor="lesson-title">{t('brain.lessons.titleLabel')}</Label>
        <Input id="lesson-title" value={title} maxLength={LIMITS.lessonTitle} placeholder={t('brain.lessons.titlePlaceholder')} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lesson-medicine">{t('brain.lessons.medicineLabel')}</Label>
        <Select value={ingredient} onValueChange={setIngredient}>
          <SelectTrigger id="lesson-medicine" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{t('brain.lessons.anyMedicine')}</SelectItem>
            {SEED_CARDS.map((c) => (
              <SelectItem key={c.ingredient} value={c.ingredient}>{pick({ en: c.nameEn, ar: c.nameAr, fr: c.nameFr })}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lesson-text">{t('brain.lessons.textLabel')}</Label>
        <Textarea id="lesson-text" value={text} maxLength={LIMITS.lessonText} rows={4} placeholder={t('brain.lessons.textPlaceholder')} onChange={(e) => setText(e.target.value)} required />
      </div>
      <Button type="submit" disabled={publish.isPending || !title.trim() || !text.trim()}>
        {publish.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} {t('brain.lessons.publish')}
      </Button>
    </form>
  );
}

const BrainPage = () => {
  const { t, pick, lang } = useT();
  useSeoMeta({ title: t('brain.seo.title'), description: t('brain.seo.description') });

  const { user } = useCurrentUser();
  const trust = useTrust();
  const lessons = useLessons();
  const offers = useOffers();
  const needs = useNeeds();
  const isPharmacist = Boolean(user && trust.data?.pharmacists.has(user.pubkey));

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<{ answer: BrainAnswer; sources: BrainSource[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Same offers Browse shows: AI-approved only, unless no checker is configured (dev).
  const liveOffers = useMemo(() => (offers.data ?? []).filter((o) => CHECKER_PUBKEYS.length === 0 || o.approved), [offers.data]);

  const ask = async (q: string) => {
    if (!user || !q.trim() || asking) return;
    setQuestion(q);
    setAsking(true);
    setError(null);
    const sources = buildSources({ question: q, cards: SEED_CARDS, lessons: lessons.data ?? [], offers: liveOffers, needs: needs.data ?? [] });
    try {
      const answer = await askBrain(user.signer, { question: q.trim().slice(0, LIMITS.question), lang, sources });
      // The checker adds Marcel's brain and the MoPH registry; show those it cited alongside ours.
      setResult({ answer, sources: [...sources, ...(answer.sources ?? []).filter((s) => s.type === 'brain' || s.type === 'registry')] });
    } catch (e) {
      setResult(null);
      setError((e as Error).message && !/fetch/i.test((e as Error).message) ? (e as Error).message : t('brain.ask.failed'));
    } finally {
      setAsking(false);
    }
  };

  const examples = [t('brain.ask.example1'), t('brain.ask.example2'), t('brain.ask.example3')];

  return (
    <RemedyLayout>
      <PageHeader title={t('brain.title')} back="/browse">
        <p className="text-lg text-muted-foreground">{t('brain.intro')}</p>
      </PageHeader>

      <section className="mb-8 space-y-3" aria-labelledby="ask-heading">
        <form
          onSubmit={(e) => { e.preventDefault(); void ask(question); }}
          className="rounded-[var(--radius)] bg-card text-card-foreground space-y-3 p-4"
        >
          <Label id="ask-heading" htmlFor="brain-question" className="type-headline flex items-center gap-2">
            <Brain className="size-5 text-tint" aria-hidden /> {t('brain.ask.label')}
          </Label>
          <Textarea
            id="brain-question"
            value={question}
            maxLength={LIMITS.question}
            rows={2}
            placeholder={t('brain.ask.placeholder')}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ask(question); } }}
            disabled={!user}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="type-footnote text-muted-foreground">{user ? t('brain.ask.noDoses') : t('brain.ask.signIn')}</p>
            <Button type="submit" disabled={!user || asking || !question.trim()}>
              {asking && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {asking ? t('brain.ask.asking') : t('brain.ask.submit')}
            </Button>
          </div>
        </form>

        {!result && !asking && user && (
          <div className="space-y-2">
            <p className="px-1 type-footnote text-muted-foreground">{t('brain.ask.examples')}</p>
            <div className="flex flex-wrap gap-2">
              {examples.map((ex) => (
                <Button key={ex} variant="secondary" size="sm" className="h-auto whitespace-normal rounded-full py-1.5 text-start" onClick={() => void ask(ex)}>
                  {ex}
                </Button>
              ))}
            </div>
          </div>
        )}

        {error && <p role="alert" className="rounded-lg bg-flag-soft p-3 text-sm font-medium text-flag-ink">{error}</p>}
        {result && <AnswerView key={result.answer.answer} result={result.answer} sources={result.sources} />}
      </section>

      <div className="space-y-8">
        <ListSection header={t('brain.lessons.header')} footer={t('brain.lessons.footer')} insetIcon>
          {(lessons.data ?? []).length === 0 ? (
            <ListRow title={<span className="text-muted-foreground">{t('brain.lessons.empty')}</span>} />
          ) : (
            lessons.data!.map((l) => (
              <ListRow
                key={l.address}
                icon={<ListIcon tone="soft"><BookOpen /></ListIcon>}
                title={<span dir="auto">{l.title}</span>}
                subtitle={<span dir="auto" className="whitespace-pre-line">{l.text}</span>}
              />
            ))
          )}
        </ListSection>

        {isPharmacist && <WriteLesson />}

        <ListSection header={t('brain.cards.header')} footer={t('brain.cards.footer')} insetIcon>
          {SEED_CARDS.filter((c) => !c.controlled).map((c) => (
            <ListRow
              key={c.ingredient}
              icon={<ListIcon tone="soft"><Package /></ListIcon>}
              title={pick({ en: c.nameEn, ar: c.nameAr, fr: c.nameFr })}
              subtitle={
                <span dir="ltr" className="block text-start rtl:text-end">
                  {c.brands.join(' · ')} — {c.strengths.join(', ')}
                </span>
              }
            />
          ))}
        </ListSection>
      </div>
    </RemedyLayout>
  );
};

export default BrainPage;
