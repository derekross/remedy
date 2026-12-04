import { useState } from 'react';
import { useNostr } from '@nostrify/react';
import { AlertTriangle, ArrowUp, ChevronDown, Loader2, Plus, RotateCcw, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppContext } from '@/hooks/useAppContext';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { useToast } from '@/hooks/useToast';
import { useT } from '@/i18n';
import { APP_BLOSSOM_SERVERS, parseBlossomServerList } from '@/lib/appBlossom';
import { APP_RELAYS } from '@/lib/appRelays';
import {
  blossomListTags,
  droppedEntries,
  lacksRemedyRelays,
  normalizeBlossomUrl,
  normalizeRelayUrl,
  relayListTags,
  sameUrl,
} from '@/lib/relaySettings';
import { cn } from '@/lib/utils';

const now = () => Math.floor(Date.now() / 1000);

/**
 * Settings → Advanced: the relays and media (Blossom) servers this device uses.
 * Collapsed by default. Changes are saved on this device and used at once (the
 * pool routes every request through them); publishing them to the user's Nostr
 * profile (NIP-65 kind 10002, BUD-03 kind 10063) is a separate, explicit action.
 */
export function AdvancedSettings() {
  const { t } = useT();
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card>
        <CardHeader>
          <CardTitle>{t('settings.advanced.title')}</CardTitle>
          <CardDescription>{t('settings.advanced.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <CollapsibleTrigger asChild>
            <Button variant="outline" aria-expanded={open}>
              {t(open ? 'settings.advanced.hide' : 'settings.advanced.show')}
              <ChevronDown className={cn('size-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-8">
            <RelaySection />
            <BlossomSection />
            <ResetAndPublish />
          </CollapsibleContent>
        </CardContent>
      </Card>
    </Collapsible>
  );
}

function AddRow({ id, label, placeholder, normalize, exists, onAdd, invalidText, duplicateText }: {
  id: string;
  label: string;
  placeholder: string;
  normalize: (v: string) => string | null;
  exists: (url: string) => boolean;
  onAdd: (url: string) => void;
  invalidText: string;
  duplicateText: string;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const url = normalize(value);
    if (!url) return setError(invalidText);
    if (exists(url)) return setError(duplicateText);
    onAdd(url);
    setValue('');
    setError(null);
  };
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          dir="ltr"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => { setValue(e.target.value); setError(null); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
        />
        <Button type="button" variant="outline" onClick={add} disabled={!value.trim()}>
          <Plus className="size-4" aria-hidden />
          {label}
        </Button>
      </div>
      {error && <p id={`${id}-error`} className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  );
}

function RelaySection() {
  const { t } = useT();
  const { config, updateConfig } = useAppContext();
  const relays = config.relayMetadata.relays;
  const save = (next: typeof relays) =>
    updateConfig((c) => ({ ...c, relayMetadata: { relays: next, updatedAt: now() } }));
  const setFlag = (url: string, flag: 'read' | 'write', on: boolean) =>
    save(relays.map((r) => (r.url === url ? { ...r, [flag]: on } : r)));
  const lacksRemedy = lacksRemedyRelays(config.relayMetadata, config.useAppRelays);

  return (
    <section className="space-y-3" aria-labelledby="adv-relays">
      <h3 id="adv-relays" className="text-base font-semibold">{t('settings.advanced.relays.title')}</h3>
      <p className="text-sm text-muted-foreground">{t('settings.advanced.relays.help')}</p>
      <ul className="divide-y rounded-md border">
        {relays.map((r) => {
          // The last read relay (or the last write relay) can't be turned off or removed.
          const lastRead = r.read && relays.filter((x) => x.read).length === 1;
          const lastWrite = r.write && relays.filter((x) => x.write).length === 1;
          return (
            <li key={r.url} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3">
              <span dir="ltr" className="w-full break-all font-mono text-sm">{r.url}</span>
              <label className="flex items-center gap-1.5 text-sm">
                <Checkbox checked={r.read} disabled={lastRead} onCheckedChange={(v) => setFlag(r.url, 'read', v === true)} />
                {t('settings.advanced.relays.read')}
              </label>
              <label className="flex items-center gap-1.5 text-sm">
                <Checkbox checked={r.write} disabled={lastWrite} onCheckedChange={(v) => setFlag(r.url, 'write', v === true)} />
                {t('settings.advanced.relays.write')}
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="ms-auto"
                disabled={lastRead || lastWrite}
                aria-label={t('settings.advanced.remove', { url: r.url })}
                onClick={() => save(relays.filter((x) => x.url !== r.url))}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>
      <AddRow
        id="adv-add-relay"
        label={t('settings.advanced.relays.add')}
        placeholder="wss://relay.example.com"
        normalize={normalizeRelayUrl}
        exists={(url) => relays.some((r) => sameUrl(r.url, url))}
        onAdd={(url) => save([...relays, { url, read: true, write: true }])}
        invalidText={t('settings.advanced.relays.invalid')}
        duplicateText={t('settings.advanced.duplicate')}
      />
      <label className="flex items-start gap-2 text-sm">
        <Checkbox
          className="mt-0.5"
          checked={config.useAppRelays}
          onCheckedChange={(v) => updateConfig((c) => ({ ...c, useAppRelays: v === true }))}
        />
        <span>
          <span className="font-medium">{t('settings.advanced.relays.includeRemedy')}</span>
          <span className="block text-muted-foreground">{t('settings.advanced.relays.includeRemedyHelp')}</span>
        </span>
      </label>
      {lacksRemedy && (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-flag-soft p-3 text-sm font-medium text-flag-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t('settings.advanced.relays.noRemedyWarning')}
        </p>
      )}
    </section>
  );
}

function BlossomSection() {
  const { t } = useT();
  const { config, updateConfig } = useAppContext();
  const servers = config.blossomServerMetadata.servers;
  const save = (next: string[]) =>
    updateConfig((c) => ({ ...c, blossomServerMetadata: { servers: next, updatedAt: now() } }));
  const move = (i: number) => {
    const next = [...servers];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    save(next);
  };

  return (
    <section className="space-y-3" aria-labelledby="adv-blossom">
      <h3 id="adv-blossom" className="text-base font-semibold">{t('settings.advanced.blossom.title')}</h3>
      <p className="text-sm text-muted-foreground">{t('settings.advanced.blossom.help')}</p>
      <ol className="divide-y rounded-md border">
        {servers.map((s, i) => (
          <li key={s} className="flex flex-wrap items-center gap-x-2 gap-y-1 p-3">
            <span dir="ltr" className="w-full break-all font-mono text-sm">{s}</span>
            {i === 0 && <span className="me-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium">{t('settings.advanced.blossom.primary')}</span>}
            {i > 0 && (
              <Button type="button" variant="ghost" size="icon" className="me-auto" aria-label={t('settings.advanced.blossom.moveUp', { url: s })} onClick={() => move(i)}>
                <ArrowUp className="size-4" aria-hidden />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={servers.length === 1 && !config.useAppBlossomServers}
              aria-label={t('settings.advanced.remove', { url: s })}
              onClick={() => save(servers.filter((x) => x !== s))}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </li>
        ))}
        {servers.length === 0 && <li className="p-3 text-sm text-muted-foreground">{t('settings.advanced.blossom.none')}</li>}
      </ol>
      <AddRow
        id="adv-add-blossom"
        label={t('settings.advanced.blossom.add')}
        placeholder="https://blossom.example.com"
        normalize={normalizeBlossomUrl}
        exists={(url) => servers.some((s) => sameUrl(s, url))}
        onAdd={(url) => save([...servers, url])}
        invalidText={t('settings.advanced.blossom.invalid')}
        duplicateText={t('settings.advanced.duplicate')}
      />
      <label className="flex items-start gap-2 text-sm">
        <Checkbox
          className="mt-0.5"
          checked={config.useAppBlossomServers}
          disabled={servers.length === 0}
          onCheckedChange={(v) => updateConfig((c) => ({ ...c, useAppBlossomServers: v === true }))}
        />
        <span>
          <span className="font-medium">{t('settings.advanced.blossom.includeRemedy')}</span>
          <span className="block text-muted-foreground">{t('settings.advanced.blossom.includeRemedyHelp')}</span>
        </span>
      </label>
      <p className="text-sm text-muted-foreground">{t('settings.advanced.blossom.photoWarning')}</p>
    </section>
  );
}

function ResetAndPublish() {
  const { t } = useT();
  const { nostr } = useNostr();
  const { user } = useCurrentUser();
  const { config, updateConfig } = useAppContext();
  const { mutateAsync: publish } = useNostrPublish();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  /** Entries the published lists have that publishing would drop: confirm first. */
  const [pendingDrop, setPendingDrop] = useState<string[] | null>(null);

  const reset = () => {
    updateConfig((c) => ({
      ...c,
      relayMetadata: { relays: APP_RELAYS.relays, updatedAt: now() },
      useAppRelays: true,
      blossomServerMetadata: { servers: APP_BLOSSOM_SERVERS.servers, updatedAt: now() },
      useAppBlossomServers: true,
    }));
    setPendingDrop(null);
    toast({ title: t('settings.advanced.resetDone') });
  };

  const saveToProfile = async (confirmed: boolean) => {
    if (!user) return;
    setBusy(true);
    try {
      const signal = AbortSignal.timeout(8000);
      const [relayEvents, blossomEvents] = await Promise.all([
        nostr.query([{ kinds: [10002], authors: [user.pubkey], limit: 1 }], { signal }),
        nostr.query([{ kinds: [10063], authors: [user.pubkey], limit: 1 }], { signal }),
      ]);
      const latest = <T extends { created_at: number }>(es: T[]) => es.sort((a, b) => b.created_at - a.created_at)[0];
      const publishedRelays = (latest(relayEvents)?.tags ?? []).filter(([n]) => n === 'r').map(([, u]) => u);
      const publishedServers = latest(blossomEvents) ? parseBlossomServerList(latest(blossomEvents)!) : [];
      const servers = config.blossomServerMetadata.servers;
      const dropped = [
        ...droppedEntries(publishedRelays, config.relayMetadata.relays.map((r) => r.url)),
        ...(servers.length > 0 ? droppedEntries(publishedServers, servers) : []),
      ];
      // Never wipe someone's published entries silently: show them and ask.
      if (dropped.length > 0 && !confirmed) {
        setPendingDrop(dropped);
        return;
      }
      const relayEvent = await publish({ kind: 10002, content: '', tags: relayListTags(config.relayMetadata) });
      const blossomEvent = servers.length > 0
        ? await publish({ kind: 10063, content: '', tags: blossomListTags(servers) })
        : undefined;
      // Mark the local lists as this version, so the next sync doesn't treat them as older.
      updateConfig((c) => ({
        ...c,
        relayMetadata: { relays: config.relayMetadata.relays, updatedAt: relayEvent.created_at },
        ...(blossomEvent ? { blossomServerMetadata: { servers, updatedAt: blossomEvent.created_at } } : {}),
      }));
      setPendingDrop(null);
      toast({ title: t('settings.advanced.published') });
    } catch (e) {
      toast({ title: t('settings.advanced.publishFailed'), description: (e as Error).message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3" aria-labelledby="adv-save">
      <h3 id="adv-save" className="text-base font-semibold">{t('settings.advanced.save.title')}</h3>
      <p className="text-sm text-muted-foreground">{t('settings.advanced.save.help')}</p>
      <div className="flex flex-wrap gap-2">
        {user && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void saveToProfile(false)}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {t('settings.advanced.save.button')}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={reset}>
          <RotateCcw className="size-4" aria-hidden />
          {t('settings.advanced.reset')}
        </Button>
      </div>
      {pendingDrop && (
        <div role="alert" className="space-y-2 rounded-md border border-destructive/40 p-3 text-sm">
          <p className="font-medium">{t('settings.advanced.save.dropTitle')}</p>
          <ul dir="ltr" className="list-disc ps-5 font-mono">
            {pendingDrop.map((u) => <li key={u} className="break-all">{u}</li>)}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void saveToProfile(true)}>
              {t('settings.advanced.save.dropConfirm')}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setPendingDrop(null)}>
              {t('settings.advanced.save.cancel')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
