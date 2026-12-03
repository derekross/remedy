import type { Translation } from '../../types';
import type en from '../en/browse';

const browse: Translation<typeof en> = {
  seo: {
    title: 'Remedy : trouver des médicaments en temps de crise',
    description:
      'Partagez vos médicaments complets et non utilisés avec ceux qui en ont besoin. Approuvés par une IA, garantis par des pharmaciens, et impossibles à supprimer par une plateforme.',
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
  emptyOffers: 'Aucune offre approuvée pour l’instant. Les offres apparaissent ici dès que l’IA approuve une boîte scellée, non utilisée.',
  emptyNeeds: 'Aucune demande ouverte ne correspond. Les demandes sont publiées sans compte : seuls le médicament et une zone approximative sont visibles.',
  flagged: {
    hidden: {
      one: '{count} offre a été signalée par un pharmacien ou un vérificateur de confiance et est masquée.',
      other: '{count} offres ont été signalées par un pharmacien ou un vérificateur de confiance et sont masquées.',
    },
    shown: {
      one: '{count} offre a été signalée par un pharmacien ou un vérificateur de confiance et est affichée ci-dessus avec un avertissement.',
      other: '{count} offres ont été signalées par un pharmacien ou un vérificateur de confiance et sont affichées ci-dessus avec un avertissement.',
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
    note: 'Les carrés montrent des zones approximatives (environ 30 à 40 km), jamais l’adresse de quelqu’un. Touchez un carré pour voir ce qu’il contient. Les images de la carte viennent d’OpenStreetMap.',
  },
  home: {
    eyebrow: 'Quand les rayons sont vides',
    title1: 'Trouvez le médicament.',
    title2: 'Pas seulement la marque.',
    intro: 'La crise coupe l’approvisionnement. Des médicaments inutilisés dorment chez les gens. Remedy aide les voisins à partager des boîtes scellées, en sécurité.',
    share: { kicker: 'Partager', title: 'J’ai un médicament inutilisé', text: 'Photographiez une boîte scellée. L’IA la lit. Publiez-la sur le tableau.' },
    browse: { kicker: 'Parcourir', title: 'Voir ce qui est disponible', text: 'Des boîtes scellées près de vous, par zone approximative seulement.' },
    need: { kicker: 'Besoin', title: 'J’ai besoin d’un médicament', text: 'Choisissez le médicament. Nous associons le principe actif, quelle que soit la marque.' },
    principles: 'Pas d’ordonnances · Pas de vente · Zones approximatives · Confiance des pharmaciens',
  },
  board: {
    title: 'Annonces',
    intro: 'Zones approximatives seulement. Boîtes scellées vérifiées par l’IA.',
    all: 'Tout',
  },
};

export default browse;
