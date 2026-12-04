import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { AppProvider } from '@/components/AppProvider';
import type { AppConfig } from '@/contexts/AppContext';
import { useAppContext } from '@/hooks/useAppContext';
import { APP_RELAYS } from '@/lib/appRelays';

const KEY = 'test-relay-settings';
const defaults: AppConfig = {
  theme: 'light',
  relayMetadata: APP_RELAYS,
  blossomServerMetadata: { servers: ['https://blossom.ditto.pub/'], updatedAt: 0 },
  useAppBlossomServers: true,
  useAppRelays: true,
};

function Probe() {
  const { config, updateConfig } = useAppContext();
  const customise = () =>
    updateConfig((c) => ({
      ...c,
      useAppRelays: false,
      relayMetadata: { relays: [{ url: 'wss://mine.example/', read: true, write: true }], updatedAt: 5 },
    }));
  return (
    <>
      <p>{`${config.useAppRelays}|${config.relayMetadata.relays.map((r) => r.url).join(',')}`}</p>
      <button type="button" onClick={customise}>customise</button>
    </>
  );
}

describe('relay settings persistence', () => {
  beforeEach(() => localStorage.clear());

  it('saves a custom relay list and the Remedy-relays switch, and reloads them', () => {
    const first = render(<AppProvider storageKey={KEY} defaultConfig={defaults}><Probe /></AppProvider>);
    fireEvent.click(screen.getByText('customise'));
    expect(screen.getByText('false|wss://mine.example/')).toBeTruthy();
    first.unmount();

    // A fresh mount (a reload) reads the same settings back from localStorage.
    render(<AppProvider storageKey={KEY} defaultConfig={defaults}><Probe /></AppProvider>);
    expect(screen.getByText('false|wss://mine.example/')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(KEY)!).useAppRelays).toBe(false);
  });
});
