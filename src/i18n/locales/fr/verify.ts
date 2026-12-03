import type { Translation } from '../../types';
import type en from '../en/verify';

const verify: Translation<typeof en> = {
  seo: {
    title: 'Se faire vérifier · Remedy',
    description: 'Devenez membre vérifié ou pharmacien vérifié sur Remedy.',
  },
  title: 'Se faire vérifier',
  role: {
    member: 'Membre vérifié',
    pharmacist: 'Pharmacien vérifié',
    memberBody: 'Pour ceux qui partagent souvent des médicaments. Un badge montre aux autres que vous avez été contrôlé.',
    pharmacistBody: 'Pour les pharmaciens diplômés. Vous pouvez vous porter garant de médicaments et répondre aux questions.',
  },
  step: 'Étape {n} sur 3 · {title}',
  back: 'Retour',
  continue: 'Continuer',
  promises: {
    key: 'Ma vérification appartient à la clé de ce compte, pas à mon nom ni à mon numéro de téléphone. Si je perds la clé, je perds la vérification et je dois tout recommencer.',
    profile: 'Je garderai ce seul profil. La confiance s’y construit avec le temps, et un nouveau compte part de zéro.',
    secret: 'Personne ne peut récupérer ma clé à ma place, ni Remedy ni un vérificateur. Je ne partagerai jamais le mot de passe de ma sauvegarde.',
  },
  warning: {
    step: 'Avant de commencer',
    title: 'Votre clé portera votre réputation',
    descriptionMember: 'Une fois membre vérifié, les gens font confiance à ce compte. Lisez et cochez chaque point.',
    descriptionPharmacist: 'Une fois pharmacien vérifié, les gens font confiance à ce compte. Lisez et cochez chaque point.',
    pharmacistTitle: 'Quiconque obtient votre clé peut agir en votre nom',
    pharmacistBody: 'Comme vous êtes pharmacien, il pourrait garantir en votre nom des médicaments faux ou périmés. Verrouillez votre téléphone et gardez votre sauvegarde privée.',
    accept: 'J’ai compris',
  },
  backup: {
    step: 'Sauvegarder votre clé',
    title: 'Sauvegardez votre clé avant de continuer',
    description: 'Impossible d’être vérifié sans sauvegarde. Sans elle, un téléphone perdu ou réinitialisé fait disparaître votre vérification.',
    stillHave: 'J’ai le fichier de sauvegarde et je me souviens de son mot de passe.',
  },
  details: {
    step: 'Vos informations',
    description: 'Votre nom, votre zone et votre pharmacie sont publics, pour que chacun puisse voir qui garantit quoi. N’ajoutez pas votre numéro de téléphone ni votre adresse.',
    fullName: 'Nom complet',
    knownName: 'Le nom sous lequel on vous connaît',
    area: 'Zone',
    areaPlaceholder: 'Choisissez votre zone',
    pharmacy: 'Pharmacie ou hôpital',
    license: 'Numéro d’inscription à l’ordre des pharmaciens',
    licenseHint: 'Privé : envoyé chiffré uniquement au point de départ de la confiance et aux vérificateurs qu’il a choisis. Jamais publié.',
    submit: 'Envoyer pour vérification',
  },
  done: {
    title: 'Demande envoyée',
    licenseSent: {
      one: 'Votre numéro d’inscription a été envoyé en privé (chiffré) à {count} vérificateur. Il ne figure pas dans votre demande publique.',
      other: 'Votre numéro d’inscription a été envoyé en privé (chiffré) à {count} vérificateurs. Il ne figure pas dans votre demande publique.',
    },
    licenseNotSent: 'Aucun vérificateur n’a pu être joint pour l’instant, donc votre numéro d’inscription n’a pas été envoyé. Montrez-le à un vérificateur en personne. Il ne figure pas dans votre demande publique.',
    badgeBefore: 'Un vérificateur va contrôler vos informations. Une fois approuvé, le badge',
    badgeAfter: 's’affiche sur ce compte.',
    keepTitle: 'Gardez ce compte',
    keepBody: 'Votre badge et la confiance que vous construisez sont liés à cette clé. Gardez votre fichier de sauvegarde et son mot de passe en lieu sûr. Si vous changez de téléphone, restaurez ce compte depuis les Réglages au lieu d’en créer un nouveau.',
    home: 'Retour à Remedy',
  },
  errorTitle: 'Impossible de joindre les relais',
  errorBody: 'Rien n’est perdu. Réessayez dans un instant.',
};

export default verify;
