import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { Ban, Check, Code, EyeOff, Lock, MapPin, MessageCircle, Network, Play, Volume2, VolumeX } from 'lucide-react';

import { Disclaimer } from '@/components/remedy/brand/Disclaimer';
import { Logo } from '@/components/remedy/brand/Logo';
import { ScanIcon, SealBadge, SealIcon } from '@/components/remedy/brand/SealBadge';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/i18n/LanguageSwitcher';
import { useT, type Key } from '@/i18n';
import { cn } from '@/lib/utils';

const VIDEO_MP4 = '/video/remedy-60s.mp4';
const VIDEO_WEBM = '/video/remedy-60s.webm';
const VIDEO_POSTER = '/video/remedy-60s-poster.jpg';
const REPO_URL = 'https://github.com/derekross/remedy';

const STEPS = [{ id: 'snap' }, { id: 'check' }, { id: 'find' }, { id: 'vouch' }] as const;

const SAFETY = [
  { id: 'decentral', icon: Network },
  { id: 'noId', icon: EyeOff },
  { id: 'city', icon: MapPin },
  { id: 'private', icon: Lock },
  { id: 'free', icon: Ban },
  { id: 'advice', icon: MessageCircle },
] as const;

function OpenButton({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <Button asChild size="lg" className={cn('h-12 rounded-full px-7 text-[17px] font-semibold', className)}>
      <Link to="/browse">{t('landing.open')}</Link>
    </Button>
  );
}

/** The film: muted autoplay loop (music on request); a poster and Play button for reduced motion. Hidden if the file is missing. */
function Film() {
  const { t } = useT();
  const ref = useRef<HTMLVideoElement>(null);
  const [missing, setMissing] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [heard, setHeard] = useState(false);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const v = ref.current;
    if (!v || reduced) return;
    v.play().catch(() => setPlaying(false));
  }, [reduced]);

  if (missing) return null;

  /** Sound on restarts the film with sound the first time, so the story is heard from the start. */
  const toggleSound = () => {
    const v = ref.current;
    if (!v) return;
    const turningOn = v.muted;
    v.muted = !turningOn;
    v.volume = 1;
    if (turningOn && !heard) {
      v.currentTime = 0;
      setHeard(true);
    }
    setMuted(!turningOn);
    v.play().catch(() => {
      // The browser refused to play with sound: fall back to muted so the film keeps going.
      v.muted = true;
      setMuted(true);
      setPlaying(false);
    });
  };

  return (
    <figure className="relative mx-auto mt-12 w-full max-w-5xl overflow-hidden rounded-[28px] bg-black shadow-[0_30px_80px_-30px_rgba(0,64,140,0.45)]">
      <video
        ref={ref}
        className="block aspect-video w-full"
        poster={VIDEO_POSTER}
        muted
        loop
        playsInline
        preload={reduced ? 'none' : 'metadata'}
        aria-label={t('landing.video.label')}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setMissing(true)}
        controls={(reduced && playing) || heard}
      >
        <source src={VIDEO_WEBM} type="video/webm" onError={() => undefined} />
        <source src={VIDEO_MP4} type="video/mp4" onError={() => setMissing(true)} />
      </video>
      {!playing && (
        <button
          type="button"
          onClick={() => void ref.current?.play()}
          className="absolute inset-0 m-auto flex size-20 items-center justify-center rounded-full bg-white/90 text-primary shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
          aria-label={t('landing.video.play')}
        >
          <Play className="size-9 translate-x-0.5 fill-current" aria-hidden />
        </button>
      )}
      {playing && !heard && (
        <button
          type="button"
          onClick={toggleSound}
          className="absolute bottom-4 end-4 inline-flex h-10 items-center gap-2 rounded-full bg-black/55 px-4 text-sm font-semibold text-white backdrop-blur hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
          {muted ? t('landing.video.soundOn') : t('landing.video.soundOff')}
        </button>
      )}
    </figure>
  );
}

/** The pitch in one picture: the deleted post next to the same offer living on Remedy. */
function RemovedVersusRemedy() {
  const { t } = useT();
  return (
    <div className="mt-10 grid gap-5 md:grid-cols-2 md:items-stretch">
      <div className="relative flex flex-col justify-between rounded-3xl border border-dashed border-black/15 bg-[#ececf1] p-6">
        <div aria-hidden className="space-y-3 opacity-45 blur-[1.5px] select-none">
          <div className="flex items-center gap-3">
            <span className="size-10 rounded-full bg-black/20" />
            <span className="h-3 w-32 rounded-full bg-black/20" />
          </div>
          <p dir="auto" className="text-xl font-semibold line-through decoration-2">{t('landing.problem.post')}</p>
        </div>
        <div className="mt-6 flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-flag text-flag-foreground">
            <Ban className="size-5" aria-hidden />
          </span>
          <div>
            <p className="font-semibold">{t('landing.problem.removed')}</p>
            <p className="text-sm text-muted-foreground">{t('landing.problem.removedHint')}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-3xl bg-white p-6 shadow-[0_1px_0_rgba(0,0,0,0.04),0_12px_40px_-20px_rgba(0,64,140,0.35)]">
        <p className="text-sm font-semibold text-tint">{t('landing.problem.lives')}</p>
        <div className="mt-4 flex items-center gap-4">
          <div aria-hidden className="relative h-20 w-16 shrink-0 rounded-lg bg-gradient-to-b from-[#f7f9fc] to-[#e4ebf5] ring-1 ring-black/10">
            <span className="absolute inset-x-0 top-3 mx-auto h-1.5 w-10 rounded-full bg-primary" />
            <span className="absolute inset-x-0 top-6 mx-auto h-1 w-8 rounded-full bg-black/15" />
            <span className="absolute bottom-2 end-2 size-4 rounded-full bg-verified-ink/80" />
          </div>
          <div className="min-w-0">
            <p className="text-xl font-semibold">{t('landing.problem.listing')}</p>
            <p className="text-sm text-muted-foreground">{t('landing.problem.listingMeta')}</p>
            <SealBadge variant="perforated" icon={<ScanIcon />} className="mt-2">{t('landing.problem.approved')}</SealBadge>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A cropped phone screen: the frame every step's picture sits in. */
function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('relative aspect-[4/5] overflow-hidden rounded-[30px] bg-black p-2 shadow-[0_24px_60px_-30px_rgba(0,64,140,0.55)]', className)}>
      <div className="relative h-full overflow-hidden rounded-[24px] bg-background">{children}</div>
    </div>
  );
}

/** A medicine carton, drawn: the same box appears in every step. */
function Carton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('relative rounded-xl bg-gradient-to-b from-white to-[#dfe5ee] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]', className)}>
      <span className="absolute inset-x-[16%] top-[13%] h-[7%] rounded-full bg-primary" />
      <span className="absolute start-[16%] top-[28%] h-[5%] w-[45%] rounded-full bg-black/20" />
      <span dir="ltr" className="absolute start-[16%] top-[38%] whitespace-nowrap text-[13px] font-bold text-foreground">500 mg</span>
    </div>
  );
}

function HowItWorks() {
  const { t } = useT();
  const step = (id: (typeof STEPS)[number]['id']) => ({
    title: t(`landing.how.steps.${id}.title` as Key),
    body: t(`landing.how.steps.${id}.body` as Key),
  });
  const pictures: Record<(typeof STEPS)[number]['id'], ReactNode> = {
    snap: (
      <Screen>
        <div className="absolute inset-0 bg-[#1c1c1e]">
          <Carton className="absolute inset-x-[26%] top-[18%] bottom-[24%]" />
          {['top-[12%] start-[14%] border-t-4 border-s-4 rounded-ss-xl', 'top-[12%] end-[14%] border-t-4 border-e-4 rounded-se-xl', 'bottom-[18%] start-[14%] border-b-4 border-s-4 rounded-es-xl', 'bottom-[18%] end-[14%] border-b-4 border-e-4 rounded-ee-xl'].map((c) => (
            <span key={c} aria-hidden className={cn('absolute size-9 border-white', c)} />
          ))}
          <span aria-hidden className="absolute bottom-[4%] inset-x-0 mx-auto size-12 rounded-full border-4 border-white bg-white/25" />
        </div>
      </Screen>
    ),
    check: (
      <Screen>
        <Carton className="absolute inset-x-[30%] top-[8%] h-[34%] opacity-60" />
        <div className="absolute inset-x-0 bottom-0 h-[62%] rounded-t-[22px] bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-verified-ink text-white"><Check className="size-6" strokeWidth={3} aria-hidden /></span>
            <div className="min-w-0">
              <p className="font-semibold leading-tight">{t('landing.problem.approved')}</p>
              <p className="text-xs text-muted-foreground">{t('landing.how.visual.sealed')}</p>
            </div>
          </div>
          <div className="mt-4 rounded-2xl bg-background p-3">
            <p className="text-sm font-semibold">{t('landing.problem.listing')}</p>
            <p className="text-xs text-muted-foreground">exp 2028-06</p>
          </div>
        </div>
      </Screen>
    ),
    find: (
      <Screen>
        <div className="flex h-full flex-col justify-end gap-2 p-3 pb-5 text-[13px] leading-snug">
          <p className="mb-auto mt-2 flex items-center justify-center gap-1 text-[11px] text-muted-foreground"><Lock className="size-3" aria-hidden /> Beirut</p>
          <p dir="auto" className="ms-auto max-w-[80%] rounded-2xl rounded-ee-md bg-primary px-3 py-2 text-primary-foreground">{t('landing.how.visual.ask')}</p>
          <p dir="auto" className="me-auto max-w-[80%] rounded-2xl rounded-es-md bg-white px-3 py-2">{t('landing.how.visual.reply')}</p>
        </div>
      </Screen>
    ),
    vouch: (
      <Screen>
        <div className="absolute inset-x-3 top-[16%] rounded-2xl bg-white p-3">
          <div className="flex items-center gap-3">
            <Carton className="h-16 w-12 shrink-0 [&>span:nth-child(3)]:hidden" />
            <p className="text-sm font-semibold leading-tight">{t('landing.problem.listing')}</p>
          </div>
          <div className="mt-3 flex flex-col items-start gap-1.5">
            <SealBadge variant="sticker" icon={<SealIcon />} className="h-6 text-[11px]">{t('landing.how.visual.verified')}</SealBadge>
            <SealBadge variant="seal" icon={<SealIcon />} className="h-6 text-[11px]">{t('landing.how.visual.batch')}</SealBadge>
          </div>
        </div>
      </Screen>
    ),
  };
  return (
    <ol className="-mx-5 mt-10 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-8 lg:overflow-visible lg:px-0">
      {STEPS.map(({ id }) => (
        <li key={id} className="w-[72vw] max-w-[300px] shrink-0 snap-start lg:w-auto lg:max-w-none">
          {pictures[id]}
          <h3 className="mt-5 text-lg font-semibold leading-snug">{step(id).title}</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{step(id).body}</p>
        </li>
      ))}
    </ol>
  );
}

const LandingPage = () => {
  const { t } = useT();
  const location = useLocation();
  useSeoMeta({
    title: t('landing.seo.title'),
    description: t('landing.seo.description'),
    ogTitle: t('landing.seo.title'),
    ogDescription: t('landing.seo.description'),
    ogImage: VIDEO_POSTER,
  });

  // Old links like /?view=map belong to Browse.
  if (location.search) return <Navigate to={`/browse${location.search}`} replace />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 pt-5">
        <Logo />
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <Button asChild variant="ghost" className="hidden rounded-full font-semibold text-tint sm:inline-flex">
            <Link to="/browse">{t('landing.open')}</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="px-5 pt-16 pb-20 text-center sm:pt-24">
          <h1 className="mx-auto max-w-4xl text-balance text-[44px] font-bold leading-[1.04] tracking-[-0.035em] rtl:leading-[1.3] rtl:tracking-normal sm:text-[72px]">
            {t('landing.hero.title')}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl">
            {t('landing.hero.lead')}
          </p>
          <OpenButton className="mt-9" />
          <Film />
        </section>

        <section className="bg-white px-5 py-20 sm:py-24">
          <div className="mx-auto max-w-5xl">
            <h2 className="text-[32px] font-bold tracking-[-0.025em] sm:text-[44px]">{t('landing.problem.title')}</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">{t('landing.problem.lead')}</p>
            <RemovedVersusRemedy />
          </div>
        </section>

        <section className="px-5 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-[32px] font-bold tracking-[-0.025em] sm:text-[44px]">{t('landing.how.title')}</h2>
            <HowItWorks />
          </div>
        </section>

        <section className="bg-white px-5 py-20 sm:py-24">
          <div className="mx-auto grid max-w-5xl gap-12 md:grid-cols-2">
            <div>
              <h2 className="text-[32px] font-bold tracking-[-0.025em] sm:text-[44px]">{t('landing.safety.title')}</h2>
              <ul className="mt-8 space-y-4">
                {SAFETY.map(({ id, icon: Icon }) => (
                  <li key={id} className="flex items-center gap-3 text-lg">
                    <Icon className="size-5 shrink-0 text-tint" aria-hidden />
                    {t(`landing.safety.items.${id}` as Key)}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-[32px] font-bold tracking-[-0.025em] sm:text-[44px]">{t('landing.why.title')}</h2>
              <p className="mt-8 text-lg leading-relaxed">{t('landing.why.body')}</p>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 font-semibold text-tint underline-offset-4 hover:underline"
              >
                <Code className="size-4" aria-hidden /> {t('landing.why.code')}
              </a>
            </div>
          </div>
        </section>

        <section className="px-5 py-24 text-center">
          <h2 className="mx-auto max-w-3xl text-balance text-[32px] font-bold tracking-[-0.025em] sm:text-[48px]">{t('landing.closing.title')}</h2>
          <p className="mt-4 text-lg text-muted-foreground">{t('landing.closing.body')}</p>
          <OpenButton className="mt-8" />
        </section>
      </main>

      <footer className="hairline-t">
        <Disclaimer className="mx-auto max-w-5xl px-5 py-6" />
      </footer>
    </div>
  );
};

export default LandingPage;
