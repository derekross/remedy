import { NSecSigner } from '@nostrify/nostrify';
import { generateSecretKey } from 'nostr-tools';
import { describe, expect, it } from 'vitest';

import { createRumor, unwrapGift, wrapRumor } from './giftWrap';
import { groupConversations, toMessage } from './messages';

const coordinate = `30402:${'a'.repeat(64)}:need-1`;

describe('NIP-17 gift wrap', () => {
  it('round-trips a message with a contact detail, for the recipient and the sender copy', async () => {
    const alice = new NSecSigner(generateSecretKey());
    const bob = new NSecSigner(generateSecretKey());
    const bobPk = await bob.getPublicKey();
    const alicePk = await alice.getPublicKey();

    const rumor = await createRumor(alice, bobPk, 'My WhatsApp: +96170123456', [
      ['a', coordinate],
      ['subject', 'Need: Insulin'],
      ['contact', 'whatsapp', '96170123456'],
    ]);
    const toBob = await wrapRumor(alice, rumor, bobPk);
    const toSelf = await wrapRumor(alice, rumor, alicePk);

    expect(toBob.pubkey).not.toBe(alicePk);
    expect(toBob.content).not.toContain('WhatsApp');

    const got = await unwrapGift(bob, toBob);
    expect(got?.content).toBe('My WhatsApp: +96170123456');
    expect(await unwrapGift(alice, toBob)).toBeUndefined();

    const bobMsg = got && toMessage(bobPk, got);
    expect(bobMsg).toMatchObject({ peer: alicePk, fromMe: false, coordinate, contact: { channel: 'whatsapp', value: '96170123456' } });

    const own = await unwrapGift(alice, toSelf);
    const aliceMsg = own && toMessage(alicePk, own);
    expect(aliceMsg).toMatchObject({ peer: bobPk, fromMe: true });

    const convs = groupConversations([aliceMsg!, aliceMsg!]);
    expect(convs).toHaveLength(1);
    expect(convs[0].messages).toHaveLength(1);
  });

  it('rejects a rumor whose author is not the sealer', async () => {
    const mallory = new NSecSigner(generateSecretKey());
    const bob = new NSecSigner(generateSecretKey());
    const bobPk = await bob.getPublicKey();
    const rumor = await createRumor(mallory, bobPk, 'hi', []);
    const forged = { ...rumor, pubkey: 'b'.repeat(64) };
    const wrap = await wrapRumor(mallory, forged, bobPk);
    expect(await unwrapGift(bob, wrap)).toBeUndefined();
  });
});
