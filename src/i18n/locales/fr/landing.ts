import type { Translation } from '../../types';
import type en from '../en/landing';

const landing: Translation<typeof en> = {
  seo: {
    title: 'Remedy : partager des médicaments que personne ne peut supprimer',
    description: 'Partagez des médicaments scellés et inutilisés avec ceux qui en ont besoin. L’IA vérifie chaque emballage, les pharmaciens se portent garants, et aucune entreprise ne peut les supprimer.',
  },
  open: 'Ouvrir Remedy',
  live: 'Voir en direct',
  hero: {
    title: 'Des médicaments partagés. Personne ne peut les supprimer.',
    lead: 'Des médicaments scellés, de ceux qui en ont à ceux qui en ont besoin.',
  },
  video: {
    label: 'Pourquoi nous avons créé Remedy, un film de 60 secondes',
    soundOn: 'Activer le son',
    soundOff: 'Couper le son',
    play: 'Lire le film',
  },
  problem: {
    title: 'Pourquoi c’est nécessaire',
    lead: 'Pendant la crise au Liban, les rayons se sont vidés. Les gens publiaient les médicaments qu’ils pouvaient donner. Les publications ont été supprimées.',
    removed: 'Cette publication a été supprimée',
    removedHint: 'Elle enfreignait les règles de la plateforme.',
    post: 'J’ai du Tylenol si quelqu’un en a besoin.',
    lives: 'Sur Remedy, elle reste en ligne',
    listing: 'Paracétamol 500 mg',
    listingMeta: 'Scellé, inutilisé · exp. 2028-06 · Beyrouth',
    approved: 'Approuvé par l’IA',
  },
  how: {
    title: 'Comment ça marche',
    visual: {
      sealed: 'Scellé, inutilisé',
      ask: 'Le paracétamol est-il toujours disponible ?',
      reply: 'Oui. On se retrouve à Beyrouth demain ?',
      verified: 'Pharmacien vérifié',
      batch: 'Lot contrôlé',
    },
    steps: {
      snap: { title: 'Photographiez un emballage non ouvert', body: 'Boîte, flacon ou plaquette. Localisation retirée.' },
      check: { title: 'L’IA le vérifie', body: 'Médicaments non ouverts et inutilisés uniquement.' },
      find: { title: 'Trouvez, échangez en privé', body: 'Votre ville, jamais votre adresse.' },
      vouch: { title: 'Les pharmaciens se portent garants', body: 'La confiance vient des gens, pas d’une entreprise.' },
    },
  },
  safety: {
    title: 'Sûr dès la conception',
    items: {
      decentral: 'Décentralisé : personne ne peut le supprimer',
      noId: 'Ni e-mail, ni téléphone, ni pièce d’identité',
      city: 'Votre ville, jamais votre adresse',
      private: 'Messages privés et chiffrés',
      free: 'Rien à vendre, aucun prix',
      advice: 'Pas un avis médical',
    },
  },
  why: {
    title: 'Pourquoi nous l’avons créé',
    body: 'En temps de crise, quelqu’un près de chez vous a le médicament qu’il vous faut. Remedy vous met en contact.',
    code: 'Voir le code',
  },
  closing: {
    title: 'Vous avez un médicament non ouvert inutile ?',
    body: 'Quelqu’un près de chez vous la cherche peut-être.',
  },
};

export default landing;
