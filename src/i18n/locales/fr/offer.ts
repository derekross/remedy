import type { Translation } from '../../types';
import type en from '../en/offer';

const offer: Translation<typeof en> = {
  seo: {
    title: 'Partager un médicament · Remedy',
    description: 'Partagez un médicament scellé inutilisé.',
  },
  title: 'Partager un médicament',
  intro: 'Boîtes scellées et inutilisées uniquement. Deux photos, vérifiées par l’IA.',
  signIn: 'Connectez-vous pour partager. Ni e-mail ni pièce d’identité.',
  slots: {
    front: { label: 'Face de la boîte', hint: 'Nom, dosage et date d’expiration visibles' },
    seal: { label: 'Scellé ou rabat d’ouverture', hint: 'Montrez qu’elle n’a jamais été ouverte' },
  },
  photoPrivacy: 'Les données de localisation sont supprimées. Seule la photo de face est publiée.',
  check: 'Vérifier la boîte',
  checking: 'Vérification de la boîte…',
  rejected: {
    title: 'Non approuvé',
    reasonHeading: 'Motif donné par l’IA',
    help: 'Boîtes scellées uniquement. Si elle l’est, reprenez la photo en bonne lumière, sceau visible.',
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
    help: 'Seule la zone est publique.',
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
    useLive: 'Utiliser la caméra en direct',
    help: 'Tenez la boîte près de la caméra, avec une bonne lumière, pour que le texte soit net.',
    take: 'Prendre la photo',
    switch: 'Changer de caméra',
    denied: 'Caméra bloquée. Autorisez-la dans la barre d’adresse, ou choisissez un fichier.',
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
    watermarkNote: 'Choisissez une ville, jamais votre adresse. La photo porte votre npub en filigrane.',
  },
};

export default offer;
