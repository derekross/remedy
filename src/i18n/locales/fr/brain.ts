import type { Translation } from '../../types';
import type en from '../en/brain';

const brain: Translation<typeof en> = {
  seo: {
    title: 'Cerveau · Remedy',
    description: 'Ce que sait le réseau Remedy : fiches médicaments, leçons de pharmaciens et disponibilités en direct.',
  },
  title: 'Cerveau',
  intro: 'Ce que sait le réseau : fiches médicaments, leçons de pharmaciens vérifiés, et ce qui est sur Remedy maintenant. Les réponses viennent uniquement de ces sources, citées.',
  ask: {
    label: 'Demander au cerveau',
    placeholder: 'Que prendre à la place du Glucophage s’il manque ?',
    submit: 'Demander',
    asking: 'Recherche dans les notes…',
    examples: 'Essayez',
    example1: 'Le Panadol est-il la même chose que le Tylenol ?',
    example2: 'Où trouver de la Ventoline ?',
    example3: 'Que prendre à la place du Glucophage s’il manque ?',
    signIn: 'Connectez-vous pour demander. Les questions sont signées avec votre clé Remedy, jamais votre nom.',
    failed: 'Le cerveau n’est pas joignable pour l’instant. Réessayez dans un moment.',
    noDoses: 'Le cerveau ne donne jamais de doses ni de diagnostics.',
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
  },
  lessons: {
    header: 'Leçons de pharmaciens vérifiés',
    empty: 'Pas encore de leçons. Les pharmaciens vérifiés peuvent ajouter de courtes notes ici, par exemple comment repérer une fausse boîte.',
    footer: 'Le cerveau n’utilise que les leçons des pharmaciens vérifiés par votre réseau.',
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
    footer: 'Les marques d’une même fiche ont le même principe actif. Vérifiez le dosage et la forme, et demandez à un pharmacien.',
    brands: 'Marques',
    strengths: 'Dosages',
  },
};

export default brain;
