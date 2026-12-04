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
  disclaimer: 'Ceci n’est pas un avis médical.',
  liveLink: 'Voir Remedy en direct',
  language: {
    label: 'Langue',
    choose: 'Choisir la langue',
    auto: 'Automatique (langue du téléphone)',
  },
  identicon: 'Compte {npub}',
  location: { denied: 'La localisation est bloquée pour ce site', deniedHelp: 'Autorisez la localisation dans les réglages du site, ou choisissez votre zone.', noTown: 'Impossible de trouver votre ville', noTownHelp: 'Tapez votre ville ou votre quartier dans la recherche.' },
  areaSearch: { placeholder: 'Rechercher une ville ou un quartier', searching: 'Recherche…', empty: 'Aucune ville ni quartier trouvé.', failed: 'Recherche de lieux indisponible. Choisissez une zone ci-dessus.', signIn: 'Connectez-vous pour chercher n’importe quelle ville, ou choisissez-en une ci-dessus.', privacy: 'Seuls le nom de la ville et une zone d’environ 20 km sont publics.' },
  tier: { label: 'Type', otc: 'Sans ordonnance', rx: 'Médicament sur ordonnance', supplement: 'Complément alimentaire' },
  install: {
    notNow: 'Plus tard',
    iosStep1: 'Touchez',
    iosStep2: 'puis « Sur l’écran d’accueil ».',
    button: 'Installer l’app',
    ios: 'Sur iPhone : touchez Partager, puis « Sur l’écran d’accueil ».',
    title: 'Installer Remedy',
    description: 'Ajoutez Remedy à votre écran d’accueil. Il s’ouvre comme une app et fonctionne avec une connexion faible.',
  },
};

export default common;
