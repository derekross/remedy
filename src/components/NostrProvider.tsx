import React, { useEffect, useMemo, useRef, useState } from 'react';
import { type NostrSigner, NostrEvent, NostrFilter, NPool, NRelay1 } from '@nostrify/nostrify';
import { getEventHash, verifyEvent } from 'nostr-tools';
import { NostrContext } from '@nostrify/react';
import { NUser, useNostrLogin } from '@nostrify/react/login';
import { useQueryClient } from '@tanstack/react-query';
import { useAppContext } from '@/hooks/useAppContext';
import { Nip07Signer } from '@/lib/Nip07Signer';
import { effectiveRelays } from '@/lib/relaySettings';
import { resetFeedMemory } from '@/hooks/useRemedyListings';

interface NostrProviderProps {
  children: React.ReactNode;
}

const NostrProvider: React.FC<NostrProviderProps> = (props) => {
  const { children } = props;
  const { config } = useAppContext();
  const { logins } = useNostrLogin();

  const queryClient = useQueryClient();

  // Use refs so the pool callbacks always see the latest data without
  // recreating the pool. The refs are written from effects (never during
  // render) to satisfy React's purity rules.
  const relayMetadataRef = useRef(config.relayMetadata);
  const useAppRelaysRef = useRef(config.useAppRelays);
  /** The read relays in force, to tell whether a settings change dropped any. */
  const readRelaysRef = useRef<string[]>(effectiveRelays(config.relayMetadata, config.useAppRelays, 'read'));

  // Stable ref to the current user's signer for NIP-42 AUTH.
  // The `open()` callback reads from this ref when a relay sends an AUTH
  // challenge, so it always uses the latest signer without recreating the pool.
  const signerRef = useRef<NostrSigner | undefined>(undefined);

  // Lazily create the pool once, via useState's initializer. This keeps
  // the render body pure (no ref writes) while guaranteeing a single
  // NPool instance per provider. The initializer runs exactly once at
  // mount, so reading refs inside its closures is safe.
  // eslint-disable-next-line react-hooks/refs
  const [pool] = useState<NPool>(() => new NPool({
    open(url: string) {
      return new NRelay1(url, {
        // Gift-wrap (1059/21059) outer signatures are redundant on the client
        // (ephemeral or group-shared key), so skip the Schnorr verify for them.
        // The event id (content hash) must still be validated so that the id we
        // index/dedupe on actually matches the event's contents; only the
        // signature check is redundant. Verify everything else in full.
        verifyEvent: (event: NostrEvent): boolean => {
          if (event.kind === 1059 || event.kind === 21059) {
            return event.id === getEventHash(event);
          }
          return verifyEvent(event);
        },

        // NIP-42: Respond to relay AUTH challenges by signing a kind
        // 22242 ephemeral event with the current user's signer.
        auth: async (challenge: string) => {
          const signer = signerRef.current;
          if (!signer) {
            throw new Error('AUTH failed: no signer available (user not logged in)');
          }
          return signer.signEvent({
            kind: 22242,
            content: '',
            tags: [
              ['relay', url],
              ['challenge', challenge],
            ],
            created_at: Math.floor(Date.now() / 1000),
          });
        },
      });
    },
    reqRouter(filters: NostrFilter[]) {
      const routes = new Map<string, NostrFilter[]>();

      // Remedy's relays plus the user's read relays (by default), or exactly the
      // user's list when they turned Remedy's off in Settings → Advanced. Remedy's
      // are included by default because a logged-in user's NIP-65 list (synced a few
      // seconds after load) usually doesn't hold Remedy's offers or approvals.
      const readRelays = effectiveRelays(relayMetadataRef.current, useAppRelaysRef.current, 'read');

      for (const url of readRelays) {
        routes.set(url, filters);
      }

      return routes;
    },
    eventRouter(_event: NostrEvent) {
      // Get write relays from metadata
      // Remedy's relays, plus the user's write relays: listings, needs, reports and
      // approvals must reach the relays every other Remedy user reads.
      // (or exactly the user's, when they chose so in Settings → Advanced).
      return effectiveRelays(relayMetadataRef.current, useAppRelaysRef.current, 'write');
    },
    // After the first relay finishes, wait this long for the rest. 200 ms cut off
    // slower relays that hold events the fastest one lacks (measured: relay.primal.net
    // ~1 s, nos.lol ~0.8 s to EOSE on a cold connection).
    eoseTimeout: 1500,
  }));

  // Derive the current signer from the active login. This mirrors the
  // logic in useCurrentUser but avoids a circular dependency (useCurrentUser
  // depends on NostrContext which we are providing here).
  const currentLogin = logins[0];
  const currentSigner = useMemo(() => {
    if (!currentLogin) return undefined;
    try {
      switch (currentLogin.type) {
        case 'nsec':
          return NUser.fromNsecLogin(currentLogin).signer;
        case 'bunker':
          return NUser.fromBunkerLogin(currentLogin, pool).signer;
        case 'extension':
          // Pinned to the login's account where the extension offers getSigner.
          return new Nip07Signer({ pubkey: currentLogin.pubkey });
        default:
          return undefined;
      }
    } catch {
      return undefined;
    }
  }, [currentLogin, pool]);

  // Keep the ref in sync so the AUTH callback always sees the latest signer.
  // Writing refs from an effect (not during render) satisfies purity rules.
  useEffect(() => {
    signerRef.current = currentSigner;
  }, [currentSigner]);

  // Relay settings changed (NIP-65 sync or Settings → Advanced): route from now on
  // with the new list, and refetch everything from it, without a reload. If a relay
  // was dropped, forget what the feed saw (it may have come only from that relay)
  // and drop cached Remedy data, so nothing from the old list lingers.
  useEffect(() => {
    relayMetadataRef.current = config.relayMetadata;
    useAppRelaysRef.current = config.useAppRelays;
    const next = effectiveRelays(config.relayMetadata, config.useAppRelays, 'read');
    const dropped = readRelaysRef.current.some((u) => !next.includes(u));
    readRelaysRef.current = next;
    if (dropped) {
      resetFeedMemory();
      queryClient.removeQueries({ queryKey: ['remedy'] });
    }
    queryClient.invalidateQueries();
  }, [config.relayMetadata, config.useAppRelays, queryClient]);

  const contextValue = useMemo(() => ({ nostr: pool }), [pool]);

  return (
    <NostrContext.Provider value={contextValue}>
      {children}
    </NostrContext.Provider>
  );
};

export default NostrProvider;
