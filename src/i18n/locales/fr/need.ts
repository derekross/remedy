import type { Translation } from '../../types';
import type en from '../en/need';

const need: Translation<typeof en> = {
  seo: {
    title: 'Besoin d’un médicament · Remedy',
    description: 'Demandez un médicament sans compte. Seuls le médicament et une zone approximative sont publics.',
  },
  title: 'J’ai besoin d’un médicament',
  medicineLabel: 'Médicament (par principe actif)',
  medicinePlaceholder: 'Choisir un médicament',
  brandHint: 'La marque n’a pas d’importance : toute marque avec le même principe actif correspond.',
  strength: 'Dosage',
  form: 'Forme',
  areaLabel: 'Votre zone',
  areaPlaceholder: 'Choisir votre zone',
  useLocation: 'Utiliser ma zone approximative',
  privacy: {
    before: 'Publié depuis une ',
    strong: 'identité à usage unique',
    after: ', pas depuis votre compte. Seuls le médicament, le dosage et une zone approximative (environ 20 km) sont publics. Rien d’autre sur vous n’est partagé.',
  },
  post: 'Publier la demande',
  yourRequests: 'Vos demandes sur cet appareil',
  none: 'Aucune pour l’instant.',
  foundIt: 'Trouvé',
  found: 'Trouvé',
  matchesHint: {
    before: 'Les offres correspondantes apparaissent en premier dans ',
    link: 'Parcourir',
    after: '.',
  },
  toast: {
    noLocation: 'Localisation indisponible',
    pickArea: 'Choisissez plutôt votre zone dans la liste.',
    locationFailed: 'Impossible d’obtenir votre position',
    posted: 'Demande publiée',
    postedDescription: 'Les personnes proches qui ont ce médicament peuvent maintenant la voir.',
    relaysFailed: 'Impossible de joindre les relais',
    relaysFailedDescription: 'Votre demande est enregistrée sur cet appareil. Réessayez dans un instant.',
    markedFound: 'Marqué comme trouvé',
  },
};

export default need;
