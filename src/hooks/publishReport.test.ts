import { describe, expect, it, vi } from 'vitest';
import type { NostrEvent } from '@nostrify/nostrify';

import { publishReport } from './useReports';
import { REMEDY_RELAYS } from '@/lib/remedy/feed';

const event = { id: 'x', kind: 1984 } as NostrEvent;

describe('publishReport', () => {
  it("sends to Remedy's relays and resolves when one accepted", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    await publishReport({ event: send }, event);
    expect(send).toHaveBeenCalledWith(event, expect.objectContaining({ relays: REMEDY_RELAYS }));
  });
  it('fails (so the app says "not delivered") when every relay refused', async () => {
    const send = vi.fn().mockRejectedValue(new AggregateError([new Error('blocked: kind 1984')]));
    await expect(publishReport({ event: send }, event)).rejects.toBeTruthy();
  });
});
