import type { Translation } from '../../types';
import type en from '../en/landing';

const landing: Translation<typeof en> = {
  seo: {
    title: 'Remedy : partager des médicaments que personne ne peut supprimer',
    description: 'Partagez des médicaments scellés et inutilisés avec ceux qui en ont besoin. L’IA vérifie chaque boîte, les pharmaciens se portent garants, et aucune entreprise ne peut les supprimer.',
  },
  open: 'Ouvrir Remedy',
  hero: {
    title: 'Des médicaments partagés. Personne ne peut les supprimer.',
    lead: 'Donnez les médicaments scellés dont vous n’avez pas besoin à quelqu’un qui en a besoin. L’IA vérifie chaque boîte, les pharmaciens se portent garants les uns des autres, et aucune entreprise ne peut les supprimer.',
  },
  video: {
    label: 'Pourquoi nous avons créé Remedy, un film de 60 secondes',
    soundOn: 'Activer le son',
    soundOff: 'Couper le son',
    play: 'Lire le film',
  },
  problem: {
    title: 'Pourquoi c’est nécessaire',
    lead: 'Pendant la crise au Liban, les rayons des pharmacies se sont vidés. Les familles gardaient des boîtes en réserve et leurs voisins en avaient besoin, alors les gens publiaient ce qu’ils avaient. Les publications ont été supprimées.',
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
    steps: {
      snap: { title: 'Photographiez une boîte scellée', body: 'Deux photos : la face et le scellé. La localisation est retirée sur votre téléphone.' },
      check: { title: 'L’IA la vérifie', body: 'Seuls les médicaments scellés, inutilisés et non périmés sont publiés. Jamais les médicaments contrôlés.' },
      find: { title: 'Trouvez et échangez en privé', body: 'Cherchez par médicament, pas par marque. Messages chiffrés, zones à l’échelle de la ville seulement.' },
      vouch: { title: 'Les pharmaciens se portent garants', body: 'Des pharmaciens vérifiés contrôlent les offres et se vérifient entre eux. La confiance vient des gens, pas d’une entreprise.' },
    },
  },
  safety: {
    title: 'Sûr dès la conception',
    items: {
      noId: 'Ni e-mail, ni téléphone, ni pièce d’identité',
      city: 'Votre ville, jamais votre adresse',
      private: 'Messages privés et chiffrés',
      free: 'Rien à vendre, aucun prix',
      advice: 'Pas un avis médical : demandez à un pharmacien',
    },
  },
  why: {
    title: 'Pourquoi nous l’avons créé',
    body: 'Un pharmacien au Liban a vu des gens chercher des médicaments que leurs voisins avaient dans un tiroir, et a vu disparaître les publications qui auraient pu les relier. Nous avons créé Remedy avec lui à AI Hack for Freedom SF 2026. L’application fonctionne sur Nostr, un réseau ouvert qu’aucune entreprise ne contrôle, et son code est open source.',
    code: 'Voir le code',
  },
  closing: {
    title: 'Vous avez une boîte scellée inutile ?',
    body: 'Quelqu’un près de chez vous la cherche peut-être.',
  },
};

export default landing;
