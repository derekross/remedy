import type { Translation } from '../../types';
import type en from '../en/browse';

const browse: Translation<typeof en> = {
  seo: {
    title: 'Remedy : trouver des médicaments en temps de crise',
    description:
      'Partagez des médicaments scellés inutilisés avec ceux qui en ont besoin.',
  },
  title: 'Trouver un médicament près de chez vous',
  intro: 'Des boîtes complètes, non utilisées, partagées par des voisins et des pharmaciens. Classées par principe actif : la marque n’a pas d’importance.',
  needCta: 'J’ai besoin d’un médicament',
  shareCta: 'Partager un médicament non utilisé',
  devMode: {
    before: 'Mode développement : le vérificateur IA n’est pas connecté (définissez ',
    after: '). Les offres non approuvées sont affichées avec une mention ; avec un vérificateur, Remedy les masque.',
  },
  matchesHeading: 'Offres correspondant à vos besoins',
  filter: {
    medicine: 'Filtrer par médicament',
    allMedicines: 'Tous les médicaments',
    area: 'Filtrer par zone',
    allAreas: 'Toutes les zones',
  },
  tabs: {
    available: 'Disponibles ({count})',
    needed: 'Recherchés ({count})',
  },
  emptyOffers: 'Aucune offre pour l’instant.',
  emptyNeeds: 'Aucune demande pour l’instant.',
  mine: {
    hidden: { one: '1 offre que vous avez signalée est masquée sur cet appareil.', other: '{count} offres que vous avez signalées sont masquées sur cet appareil.' },
    shown: { one: '1 offre masquée est affichée.', other: '{count} offres masquées sont affichées.' },
    show: 'Afficher',
    hide: 'Masquer à nouveau',
  },
  flagged: {
    hidden: {
      one: '1 offre signalée masquée.',
      other: '{count} offres signalées masquées.',
    },
    shown: {
      one: '1 offre signalée affichée avec un avertissement.',
      other: '{count} offres signalées affichées avec un avertissement.',
    },
    hide: 'Masquer les offres signalées',
    show: 'Afficher quand même',
  },
  aPharmacist: 'un pharmacien',
  batchChecked: 'Marqué comme lot vérifié',
  publishFailed: 'Publication impossible',
  view: { label: 'Affichage', list: 'Liste', map: 'Carte' },
  map: {
    cellLabel: '{area} : {offers} disponible(s), {needs} besoin(s)',
    unknownArea: 'Zone',
    showing: 'Zone : {area}',
    clear: 'Toutes les zones',
    empty: 'Rien sur la carte pour l’instant.',
    emptyBody: 'Les médicaments proposés et demandés s’affichent ici par zone approximative.',
    legendOffers: 'Disponible',
    legendNeeds: 'Demandé',
    note: 'Zones approximatives (~30–40 km), jamais une adresse.',
  },
  home: {
    eyebrow: 'Quand les rayons sont vides',
    title1: 'Trouvez le médicament.',
    title2: 'Pas seulement la marque.',
    intro: 'Des voisins partagent des médicaments scellés et inutilisés.',
    share: { kicker: 'Partager', title: 'J’ai un médicament inutilisé', text: 'Photographiez un emballage non ouvert. L’IA le vérifie.' },
    browse: { kicker: 'Parcourir', title: 'Voir ce qui est disponible', text: 'Médicaments scellés près de vous.' },
    need: { kicker: 'Besoin', title: 'J’ai besoin d’un médicament', text: 'Toute marque au même principe actif.' },
    principles: 'Pas d’ordonnances · Pas de vente · Zones approximatives',
    live: {
      label: 'En direct',
      aria: 'Voir Remedy en direct : {shared}, {requests}, {handed}',
      shared: { one: '{count} partagé', other: '{count} partagés' },
      requests: { one: '{count} demande', other: '{count} demandes' },
      handed: { one: '{count} remis', other: '{count} remis' },
    },
  },
  board: {
    title: 'Annonces',
    intro: 'Médicaments non ouverts, vérifiés par l’IA.',
    all: 'Tout',
  },
};

export default browse;
