import type { Translation } from '../../types';
import type en from '../en/browse';

const browse: Translation<typeof en> = {
  seo: {
    title: 'Remedy : trouver des médicaments en temps de crise',
    description: 'Trouvez des offres de médicaments examinées sur photos. Une inspection par un pharmacien est requise avant transfert.',
  },
  title: 'Trouver un médicament près de chez vous',
  intro: 'Des offres candidates examinées sur photos, partagées par des voisins et pharmaciens. Classées par principe actif, avec inspection physique obligatoire.',
  needCta: 'J’ai besoin d’un médicament',
  shareCta: 'Partager un médicament',
  checkerUnavailable: 'Aucun vérificateur photo de confiance n’est connecté. Les offres de médicaments restent masquées jusqu’à ce que l’examen soit disponible.',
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
  emptyOffers: 'Aucune offre examinée sur photos ne correspond. Les offres publiées nécessitent toujours une inspection par un pharmacien avant transfert.',
  emptyNeeds: 'Aucune demande pour l’instant.',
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
    note: 'Zones approximatives (~30–40 km). Carte : OpenStreetMap.',
  },
  home: {
    eyebrow: 'Quand les rayons sont vides',
    title1: 'Trouvez le médicament.',
    title2: 'Pas seulement la marque.',
    intro: 'Des voisins partagent des offres de médicaments examinées sur photos.',
    share: { kicker: 'Partager', title: 'J’ai un médicament inutilisé', text: 'Quatre photos. L’IA examine les preuves visibles.' },
    browse: { kicker: 'Parcourir', title: 'Voir ce qui est disponible', text: 'Offres examinées sur photos près de vous.' },
    need: { kicker: 'Besoin', title: 'J’ai besoin d’un médicament', text: 'Toute marque au même principe actif.' },
    principles: 'Pas d’ordonnances · Pas de vente · Zones approximatives',
  },
  board: {
    title: 'Annonces',
    intro: 'Offres candidates examinées sur photos. L’inspection par un pharmacien reste requise.',
    all: 'Tout',
  },
};

export default browse;
