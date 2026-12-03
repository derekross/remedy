import type { Translation } from '../../types';
import type en from '../en/offer';

const offer: Translation<typeof en> = {
  seo: {
    title: 'Partager un médicament · Remedy',
    description: 'Photographiez une boîte complète, non utilisée. L’IA l’approuve avant sa publication.',
  },
  title: 'Partager un médicament',
  intro: 'Uniquement des boîtes complètes, non utilisées. Prenez deux photos : l’IA lit la boîte et l’approuve avant sa publication.',
  signIn: 'Partager un médicament utilise votre identité Remedy, pour que voisins et pharmaciens puissent vous faire confiance avec le temps. Ni e-mail ni pièce d’identité.',
  slots: {
    front: { label: 'Face de la boîte', hint: 'Nom, dosage et date d’expiration visibles' },
    seal: { label: 'Scellé ou rabat d’ouverture', hint: 'Montrez qu’elle n’a jamais été ouverte' },
  },
  photoPrivacy: 'Les données de localisation sont retirées des photos sur votre téléphone. L’IA ne les garde pas ; seule la photo de face est publiée avec une offre approuvée.',
  check: 'Vérifier la boîte',
  checking: 'Vérification de la boîte…',
  rejected: {
    title: 'Non approuvé',
    reasonHeading: 'Motif donné par l’IA',
    help: 'Seules les boîtes complètes jamais ouvertes peuvent être partagées. Si la vôtre est scellée, reprenez les photos à la lumière du jour, scellé face à l’appareil.',
    retake: 'Reprendre les photos',
  },
  approved: {
    title: 'Approuvé par l’IA',
    sealed: 'Boîte scellée, non utilisée',
    expiry: 'Expiration : {date}',
    box: 'Boîte : {brand}',
  },
  area: {
    label: 'Votre zone',
    placeholder: 'Choisissez votre zone',
    useLocation: 'Utiliser ma zone approximative',
    help: 'Seule la zone est publique. Le lieu et l’heure exacts se décident en message privé.',
  },
  list: 'Publier',
  startOver: 'Recommencer',
  toast: {
    photoError: 'Impossible de lire cette photo',
    photoErrorHelp: 'Reprenez-la.',
    checkerUnavailable: 'Vérification par l’IA indisponible',
    locationError: 'Impossible d’obtenir votre position',
    locationErrorHelp: 'Choisissez plutôt votre zone dans la liste.',
    listed: 'Publié',
    listedHelp: 'Les personnes qui ont besoin de ce médicament près de chez vous peuvent maintenant le trouver.',
    listError: 'Impossible de publier',
  },
  forms: {
    tablet: 'comprimés',
    capsule: 'gélules',
    syrup: 'sirop',
    suspension: 'suspension',
    inhaler: 'inhalateur',
    pen: 'stylo',
    vial: 'flacon',
  },
  camera: {
    use: 'Utiliser la caméra',
    chooseFile: 'Choisir un fichier',
    help: 'Tenez la boîte près de la caméra, avec une bonne lumière, pour que le texte soit net.',
    take: 'Prendre la photo',
    switch: 'Changer de caméra',
    denied: 'L’accès à la caméra a été bloqué. Autorisez la caméra dans la barre d’adresse du navigateur, ou choisissez une photo.',
    unavailable: 'Aucune caméra trouvée. Choisissez une photo.',
  },
  confirm: {
    ready: 'Prêt',
    medicine: 'Médicament',
    brand: 'Boîte',
    strength: 'Dosage',
    form: 'Forme',
    expiry: 'Expiration',
    package: 'Emballage',
    sealed: 'Scellé',
    watermarkNote: 'Ensuite : choisissez une zone approximative (une ville, jamais votre adresse). La photo publiée porte votre npub abrégé en filigrane.',
  },
};

export default offer;
