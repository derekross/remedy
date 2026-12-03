import type { Translation } from '../../types';
import type en from '../en/common';

const common: Translation<typeof en> = {
  back: 'Retour',
  appName: 'Remedy',
  nav: {
    main: 'Menu principal',
    browse: 'Parcourir',
    need: 'Besoin',
    share: 'Partager',
    messages: 'Messages',
    trust: 'Confiance',
    brain: 'Assistant',
    settings: 'Réglages',
    settingsAtRisk: 'Réglages : votre clé n’est pas sauvegardée',
    backUpKey: 'Sauvegardez votre clé',
    home: 'Remedy, parcourir les médicaments',
  },
  disclaimer: 'Ceci n’est pas un avis médical. Demandez à un pharmacien.',
  language: {
    label: 'Langue',
    choose: 'Choisir la langue',
    auto: 'Automatique (langue du téléphone)',
  },
};

export default common;
