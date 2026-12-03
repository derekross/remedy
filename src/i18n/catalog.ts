/* Generated layout: one file per namespace per language. Page work adds keys to its own namespace files only. */
import en_common from './locales/en/common';
import en_browse from './locales/en/browse';
import en_listing from './locales/en/listing';
import en_need from './locales/en/need';
import en_offer from './locales/en/offer';
import en_messages from './locales/en/messages';
import en_trust from './locales/en/trust';
import en_verify from './locales/en/verify';
import en_settings from './locales/en/settings';
import en_misc from './locales/en/misc';
import ar_common from './locales/ar/common';
import ar_browse from './locales/ar/browse';
import ar_listing from './locales/ar/listing';
import ar_need from './locales/ar/need';
import ar_offer from './locales/ar/offer';
import ar_messages from './locales/ar/messages';
import ar_trust from './locales/ar/trust';
import ar_verify from './locales/ar/verify';
import ar_settings from './locales/ar/settings';
import ar_misc from './locales/ar/misc';
import fr_common from './locales/fr/common';
import fr_browse from './locales/fr/browse';
import fr_listing from './locales/fr/listing';
import fr_need from './locales/fr/need';
import fr_offer from './locales/fr/offer';
import fr_messages from './locales/fr/messages';
import fr_trust from './locales/fr/trust';
import fr_verify from './locales/fr/verify';
import fr_settings from './locales/fr/settings';
import fr_misc from './locales/fr/misc';

const en = { common: en_common, browse: en_browse, listing: en_listing, need: en_need, offer: en_offer, messages: en_messages, trust: en_trust, verify: en_verify, settings: en_settings, misc: en_misc, };
const ar = { common: ar_common, browse: ar_browse, listing: ar_listing, need: ar_need, offer: ar_offer, messages: ar_messages, trust: ar_trust, verify: ar_verify, settings: ar_settings, misc: ar_misc, };
const fr = { common: fr_common, browse: fr_browse, listing: fr_listing, need: fr_need, offer: fr_offer, messages: fr_messages, trust: fr_trust, verify: fr_verify, settings: fr_settings, misc: fr_misc, };

export type Catalog = typeof en;
export const catalogs = { en, ar, fr } as const;
