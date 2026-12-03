import type { Translation } from '../../types';
import type en from '../en/brain';

const brain: Translation<typeof en> = {
  seo: {
    title: 'Assistant · Remedy',
    description: 'Posez vos questions sur les médicaments.',
  },
  title: 'Assistant',
  intro: 'Réponses tirées des notes de pharmaciens et des annonces, avec sources.',
  ask: {
    label: 'Demander à l’assistant',
    placeholder: 'Que prendre à la place du Glucophage s’il manque ?',
    submit: 'Demander',
    asking: 'Recherche dans les notes…',
    examples: 'Essayez',
    example1: 'Le Panadol est-il la même chose que le Tylenol ?',
    example2: 'Où trouver de la Ventoline ?',
    example3: 'Que prendre à la place du Glucophage s’il manque ?',
    signIn: 'Connectez-vous pour demander.',
    failed: 'L’assistant est injoignable. Réessayez.',
    noDoses: 'Ni doses ni diagnostics.',
  },
  answer: {
    heading: 'Réponse',
    refused: 'Demandez à un pharmacien',
    notFound: 'Pas encore dans les notes',
    sources: 'Sources',
  },
  source: {
    card: 'Fiche médicament',
    lesson: 'Leçon de pharmacien',
    stock: 'Sur Remedy maintenant',
    brain: 'Le cerveau de Marcel',
    registry: 'Liste du ministère de la Santé (Liban)',
  },
  lessons: {
    header: 'Leçons de pharmaciens vérifiés',
    empty: 'Pas encore de leçons.',
    footer: 'Uniquement de pharmaciens vérifiés par votre réseau.',
    write: 'Écrire une leçon',
    titleLabel: 'Titre',
    titlePlaceholder: 'Repérer un faux Panadol',
    textLabel: 'Leçon',
    textPlaceholder: 'Quoi vérifier sur la boîte, que faire à la place…',
    medicineLabel: 'Médicament',
    anyMedicine: 'Tout médicament',
    publish: 'Publier la leçon',
    published: 'Leçon publiée',
    failed: 'Publication impossible',
  },
  cards: {
    header: 'Fiches médicaments',
    footer: 'Même fiche, même principe actif. Vérifiez dosage et forme.',
    brands: 'Marques',
    strengths: 'Dosages',
  },
};

export default brain;
