import { useContext } from 'react';

import { LanguageContext } from './context';

/** `const { t, lang, dir } = useT();` then `t('common.nav.browse')` or `t('browse.count', { count: 3 })`. */
export function useT() {
  return useContext(LanguageContext);
}
