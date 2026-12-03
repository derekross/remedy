import type { Translation } from '../../types';
import type en from '../en/listing';

const listing: Translation<typeof en> = {
  match: 'Correspond à votre besoin',
  badge: {
    flagged: 'Signalé',
    batchChecked: 'Lot vérifié',
    pharmacist: 'Pharmacien vérifié',
    member: 'Membre vérifié',
    approved: 'Approuvé par l’IA',
    notApproved: 'Non approuvé',
    registered: 'Enregistré au ministère',
    registeredNotMarketed: 'Enregistré au ministère, non commercialisé',
    registryHelp: 'Sur la liste du ministère de la Santé publique libanais, n° {regNo} ({date})',
  },
  forms: {
    tablet: 'comprimé',
    syrup: 'sirop',
    capsule: 'gélule',
    suspension: 'suspension',
    inhaler: 'inhalateur',
    pen: 'stylo',
    vial: 'flacon',
  },
  expiry: 'Exp. {date}',
  time: {
    justNow: 'à l’instant',
    minutes: { one: 'il y a {count} min', other: 'il y a {count} min' },
    hours: { one: 'il y a {count} h', other: 'il y a {count} h' },
    days: { one: 'il y a {count} jour', other: 'il y a {count} jours' },
  },
  checkedBy: 'Vérifié par {names}',
  listSeparator: ', ',
  flaggedWarning: 'Un vérificateur a signalé cette offre. Ne l’utilisez pas sans demander à un pharmacien.',
  askForThis: 'Demander',
  canHelp: 'Je peux aider',
  batchCheckButton: 'Lot vérifié',
  report: {
    button: 'Signaler',
    title: 'Signaler cette offre',
    description: 'Anonyme. Les vérificateurs l’examinent.',
    send: 'Envoyer le signalement',
    sent: 'Signalement envoyé',
    sentDescription: 'Un pharmacien ou un vérificateur va l’examiner.',
    failed: 'Impossible de joindre les relais',
    failedDescription: 'Réessayez dans un instant.',
  },
  photoBy: 'Photo · {npub}',
};

export default listing;
