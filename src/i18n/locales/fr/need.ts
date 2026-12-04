import type { Translation } from '../../types';
import type en from '../en/need';

const need: Translation<typeof en> = {
  seo: {
    title: 'Besoin d’un médicament · Remedy',
    description: 'Demandez un médicament. Sans compte.',
  },
  title: 'J’ai besoin d’un médicament',
  medicineLabel: 'Médicament',
  medicinePlaceholder: 'Choisir un médicament',
  brandHint: 'Cherchez par principe actif (ex. paracétamol) ou par une marque de la liste du ministère de la Santé libanais. Toute marque avec les mêmes principes actifs correspond.',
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
  medicineSearch: {
    anyBrand: 'Toutes marques',
    placeholder: 'Cherchez un principe actif ou une marque, ex. paracetamol',
    searching: 'Recherche dans les listes de médicaments libanaises…',
    empty: 'Aucun médicament de ce nom dans les listes de médicaments libanaises.',
    failed: 'La recherche de médicaments est indisponible. Réessayez, ou cherchez avec une photo.',
    change: 'Changer',
  },
  photo: {
    fromLibrary: 'Choisir une photo existante',
    button: 'Rechercher avec une photo',
    help: 'Photographiez un flacon vide, une plaquette ou une étiquette : l’IA remplit le médicament. La photo n’est ni conservée ni publiée.',
    checking: 'Lecture de la photo…',
    found: '{name} trouvé. Vérifiez le dosage et la forme ci-dessous.',
    unreadable: 'Impossible de lire le médicament. Reprenez la photo de plus près, bien éclairée, avec le nom visible.',
    notListed: 'Aucun médicament avec ce principe actif ({name}) n’est sur les listes des médicaments commercialisés au Liban : Remedy ne peut pas encore l’accepter.',
    notListedNoName: 'Ce principe actif n’est pas sur les listes des médicaments commercialisés au Liban : Remedy ne peut pas encore l’accepter.',
    unavailable: 'La liste des médicaments de Remedy est indisponible pour le moment. Réessayez dans quelques minutes.',
    noIngredient: 'Principe actif illisible. Photographiez le côté ou l’étiquette où les composants sont indiqués.',
    controlled: 'Les médicaments contrôlés ne peuvent pas être demandés sur Remedy.',
    failed: 'Impossible de vérifier la photo.',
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
