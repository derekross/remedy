/** French for the "impact" namespace. */
const impact = {
  seo: {
    title: 'Remedy en direct : des médicaments partagés sur Nostr',
    description: 'Chiffres en direct du réseau Nostr : médicaments proposés, demandés et remis sur Remedy. Chaque chiffre est un événement public vérifiable.',
  },
  eyebrow: 'En direct du réseau Nostr',
  title: 'Remedy, en ce moment',
  lead: 'Chaque chiffre de cette page est un événement public. Rien n’est estimé, et vous pouvez tout vérifier vous-même.',
  since: 'Depuis le {date}',
  status: {
    live: 'En direct',
    connecting: 'Connexion',
  },
  actions: {
    open: 'Ouvrir Remedy',
    fullscreen: 'Plein écran',
    exitFullscreen: 'Quitter le plein écran',
  },
  stats: {
    offers: { label: 'Médicaments partagés', hint: 'Tous vérifiés par l’IA' },
    needs: { label: 'Demandes', hint: 'Publiées sans compte' },
    closed: { label: 'Remis', hint: 'Donnés ou reçus' },
    areas: { label: 'Lieux', hint: { one: '{count} annonce au Liban', other: '{count} annonces au Liban' } },
  },
  map: {
    title: 'Où ça se passe',
    hint: 'Zones approximatives, jamais une adresse',
    lebanon: 'Liban',
    world: 'Monde',
    cell: '{place} : {offers} partagés, {needs} demandés',
  },
  feed: {
    title: 'Activité en direct',
    empty: 'Rien pour l’instant. Les nouvelles annonces apparaissent ici dès leur publication.',
    offer: 'Partagé',
    need: 'Demandé',
    given: 'Remis',
    received: 'Reçu',
    new: 'Nouveau',
    somewhere: 'Quelque part',
  },
  growth: {
    title: 'Croissance',
    offers: 'Partagés',
    needs: 'Demandés',
    empty: 'Le graphique commence avec la première annonce.',
  },
  medicines: {
    title: 'Médicaments les plus listés',
  },
  trust: {
    title: 'Vérifiés, pas seulement publiés',
    ai: { one: '{count} offre approuvée par le vérificateur IA', other: '{count} offres approuvées par le vérificateur IA' },
    moph: { one: '{count} enregistrée au ministère libanais de la Santé', other: '{count} enregistrées au ministère libanais de la Santé' },
    note: 'Boîtes scellées uniquement, lues sur la photo. Les médicaments contrôlés sont refusés.',
  },
  qr: {
    title: 'Essayez maintenant',
    lead: 'Scannez, demandez un médicament et regardez-le apparaître sur la carte.',
    label: 'Code QR pour {url}',
  },
  verify: {
    title: 'Ne faites pas confiance à cette page. Vérifiez-la.',
    lead: 'Remedy n’a pas de base de données. Ces chiffres viennent d’événements Nostr publics : lancez cette requête sur l’un de nos relais et comptez vous-même.',
    filter: 'Filtre',
    command: 'Avec nak',
    copy: 'Copier',
    copied: 'Copié',
    relays: 'Relais',
  },
  error: 'Impossible de joindre les relais. Vérifiez votre connexion ; la page réessaie toute seule.',
  devMode: 'Mode dev : aucun vérificateur IA n’est configuré, donc chaque offre compte.',
};

export default impact;
