import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { useNostrLogin } from '@nostrify/react/login';

import { TestApp } from '@/test/TestApp';
import { AutoAccount } from './AutoAccount';
import { GENERATED_STORAGE_KEY } from '@/lib/remedy/keyBackup';

function Probe() {
  const { logins } = useNostrLogin();
  return <output data-testid="logins">{JSON.stringify(logins.map((l) => ({ type: l.type, pubkey: l.pubkey })))}</output>;
}

const readLogins = (): { type: string; pubkey: string }[] => JSON.parse(screen.getByTestId('logins').textContent ?? '[]');

describe('AutoAccount', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('gives a new visitor exactly one key and remembers it was made here', async () => {
    render(
      <TestApp>
        <AutoAccount />
        <Probe />
      </TestApp>,
    );

    await waitFor(() => expect(readLogins()).toHaveLength(1));
    const [login] = readLogins();
    expect(login.type).toBe('nsec');
    expect(JSON.parse(localStorage.getItem(GENERATED_STORAGE_KEY) ?? '[]')).toEqual([login.pubkey]);
  });
});
