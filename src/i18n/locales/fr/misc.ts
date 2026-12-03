import type { Translation } from '../../types';
import type en from '../en/misc';

const misc: Translation<typeof en> = {
  notFound: {
    seoTitle: '404 - Page introuvable',
    seoDescription: 'Page introuvable.',
    message: 'Oups ! Page introuvable',
    home: 'Retour à l’accueil',
  },
};

export default misc;
