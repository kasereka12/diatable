/**
 * Legal pages shared by the website and the app: legal notice, terms of use
 * (CGU) and terms of sale (CGV), in French and English.
 *
 * DRAFT TO BE REVIEWED BY A LAWYER (Moroccan law: loi 31-08 consumer
 * protection, loi 09-08 personal data, loi 53-05 electronic exchanges).
 * The company details below are placeholders: fill LEGAL_INFO once, every
 * page uses it. The French text prevails.
 *
 * Paragraph format: a string starting with "- " is shown as a bullet.
 */

export type LegalDocId = 'mentions' | 'cgu' | 'cgv'
export type LegalLang = 'fr' | 'en'

export interface LegalSection { title: string; body: string[] }
export interface LegalDoc { id: LegalDocId; title: string; updated: string; intro: string; sections: LegalSection[] }

/** Company details: TO FILL IN before publishing in the stores. */
export const LEGAL_INFO = {
  companyName: '[À compléter : raison sociale]',
  legalForm: '[À compléter : forme juridique, ex. SARL]',
  capital: '[À compléter : capital social] MAD',
  address: '[À compléter : adresse du siège social]',
  rc: '[À compléter : n° RC et tribunal]',
  ice: '[À compléter : n° ICE]',
  taxId: '[À compléter : identifiant fiscal]',
  director: '[À compléter : nom du directeur de la publication]',
  cndp: '[À compléter : n° de récépissé de déclaration CNDP]',
  court: '[À compléter : ville du tribunal compétent, ex. Casablanca]',
  dbRegion: '[À compléter : région d’hébergement du projet Supabase]',
  email: 'contact@diatable.com',
  phone: '+212 76 18 41 41',
  site: 'www.diatable.com',
} as const

export const LEGAL_UPDATED = { fr: '15 décembre 2026', en: '15 December 2026' } as const

const L = LEGAL_INFO

// ─── Français ─────────────────────────────────────────────────────────────────

const MENTIONS_FR: LegalDoc = {
  id: 'mentions',
  title: 'Mentions légales',
  updated: LEGAL_UPDATED.fr,
  intro: 'Informations sur l’éditeur et l’hébergement du site www.diatable.com et de l’application DiaTable.',
  sections: [
    { title: 'Éditeur', body: [
      `${L.companyName}, ${L.legalForm} au capital de ${L.capital}.`,
      `Siège social : ${L.address}.`,
      `RC : ${L.rc} · ICE : ${L.ice} · IF : ${L.taxId}.`,
      `Contact : ${L.email} · ${L.phone} (appel ou WhatsApp).`,
    ] },
    { title: 'Directeur de la publication', body: [L.director] },
    { title: 'Hébergement', body: [
      'Site web : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis.',
      `Base de données, comptes et fichiers : Supabase Inc., États-Unis, ${L.dbRegion}.`,
    ] },
    { title: 'Propriété intellectuelle', body: [
      'La marque DiaTable, le logo, les textes, la charte graphique et le code du site et de l’application appartiennent à l’éditeur. Toute reproduction sans autorisation écrite est interdite.',
      'Les photos, menus et descriptions publiés par les vendeurs restent leur propriété ; ils autorisent DiaTable à les afficher sur la plateforme et dans sa communication.',
    ] },
    { title: 'Données personnelles', body: [
      `Les traitements de données personnelles sont déclarés auprès de la Commission nationale de contrôle de la protection des données à caractère personnel (CNDP), récépissé ${L.cndp}, conformément à la loi 09-08.`,
      'Le détail figure dans la politique de confidentialité, accessible depuis le site et l’application.',
    ] },
    { title: 'Cookies', body: [
      'Le site utilise des cookies nécessaires à son fonctionnement et, seulement avec votre accord, des cookies de mesure d’audience (Google Analytics). Vous pouvez changer d’avis à tout moment depuis le bandeau cookies.',
    ] },
  ],
}

const CGU_FR: LegalDoc = {
  id: 'cgu',
  title: 'Conditions générales d’utilisation',
  updated: LEGAL_UPDATED.fr,
  intro: `Les présentes conditions encadrent l’utilisation du site www.diatable.com et de l’application DiaTable (la « Plateforme »), éditées par ${L.companyName}. Créer un compte ou utiliser la Plateforme vaut acceptation de ces conditions.`,
  sections: [
    { title: '1. Objet', body: [
      'DiaTable met en relation des clients avec des restaurants, des cuisiniers à domicile et des traiteurs proposant des cuisines du monde au Maroc (les « Vendeurs »), ainsi qu’avec des livreurs indépendants (les « Livreurs »).',
      'Les conditions de vente des commandes figurent dans les conditions générales de vente (CGV).',
    ] },
    { title: '2. Compte', body: [
      'La Plateforme s’adresse aux personnes majeures. Le compte est personnel : vous êtes responsable de la confidentialité de vos accès et des actions faites avec votre compte.',
      'Les informations fournies (nom, téléphone, adresse) doivent être exactes : elles servent à préparer et livrer vos commandes.',
      'Vous pouvez supprimer votre compte à tout moment depuis l’application (Compte) ou en écrivant à ' + L.email + '. Certaines données sont conservées le temps imposé par la loi (factures, comptabilité).',
    ] },
    { title: '3. Rôle de DiaTable', body: [
      'DiaTable vérifie chaque Vendeur avant sa mise en ligne, fournit les outils de commande, de paiement, de messagerie et de suivi, et organise la livraison.',
      'Chaque Vendeur reste responsable de ses plats : composition, hygiène, respect de la chaîne du froid, informations sur les allergènes, prix et disponibilité.',
      '[À valider par le juriste : statut des cuisiniers à domicile non immatriculés qui vendent sous l’enseigne DiaTable, et responsabilité qui en découle.]',
    ] },
    { title: '4. Vendeurs et Livreurs', body: [
      'Les Vendeurs et les Livreurs acceptent en plus les conditions partenaires qui leur sont propres (commission, formules, caution, retenues, documents demandés).',
      'DiaTable peut refuser, suspendre ou retirer un partenaire qui ne respecte pas ces règles ou met en danger les clients.',
    ] },
    { title: '5. Bon usage', body: [
      'Il est interdit notamment :',
      '- de passer de fausses commandes ou de commander sans intention de payer ;',
      '- de publier des contenus faux, injurieux, discriminatoires ou contraires à la loi ;',
      '- de harceler un Vendeur, un Livreur ou un client, y compris par la messagerie ;',
      '- de contourner la Plateforme pour éviter les frais, ou de tenter d’en perturber le fonctionnement.',
    ] },
    { title: '6. Avis', body: [
      'Seul un client ayant commandé peut laisser un avis. Les avis doivent être sincères et porter sur l’expérience vécue.',
      'DiaTable peut retirer un avis contraire à ces règles ; un Vendeur peut y répondre publiquement.',
    ] },
    { title: '7. Données personnelles', body: [
      'Le traitement de vos données est décrit dans la politique de confidentialité. Vous disposez d’un droit d’accès, de rectification et d’opposition (loi 09-08), à exercer à ' + L.email + '.',
      'Pendant une course, la position du Livreur est partagée avec le client concerné. L’adresse exacte d’un cuisinier à domicile n’est communiquée qu’au Livreur chargé de la récupération.',
    ] },
    { title: '8. Disponibilité et responsabilité', body: [
      'DiaTable fait ses meilleurs efforts pour que la Plateforme soit disponible, sans pouvoir le garantir en permanence (maintenance, panne d’un prestataire, réseau).',
      'DiaTable n’est pas responsable des dommages indirects ni de l’usage de la Plateforme contraire aux présentes conditions.',
    ] },
    { title: '9. Suspension', body: [
      'En cas de manquement grave (fraude, harcèlement, impayés répétés), DiaTable peut suspendre ou fermer un compte, après avoir informé l’utilisateur sauf urgence.',
    ] },
    { title: '10. Modification', body: [
      'Ces conditions peuvent évoluer. La version en vigueur est datée en haut de page ; en cas de changement important, vous en êtes informé dans l’application ou par e-mail.',
    ] },
    { title: '11. Droit applicable', body: [
      `Les présentes conditions sont soumises au droit marocain. À défaut d’accord amiable, les litiges relèvent des tribunaux de ${L.court}, sous réserve des règles protégeant le consommateur.`,
      `Contact : ${L.email} · ${L.phone}.`,
    ] },
  ],
}

const CGV_FR: LegalDoc = {
  id: 'cgv',
  title: 'Conditions générales de vente',
  updated: LEGAL_UPDATED.fr,
  intro: 'Les présentes conditions s’appliquent à toute commande passée sur le site ou l’application DiaTable. Valider une commande vaut acceptation de ces conditions.',
  sections: [
    { title: '1. Commande', body: [
      'Une commande regroupe des plats d’un seul Vendeur. Avant de la valider, vous voyez le détail des plats, des options, des frais et le total à payer.',
      'La commande est enregistrée à sa validation ; vous recevez une confirmation dans l’application et par e-mail. Le Vendeur la confirme ensuite selon ses disponibilités.',
      'Une commande peut être programmée pour plus tard, sur les créneaux proposés selon les horaires du Vendeur.',
    ] },
    { title: '2. Prix et frais', body: [
      'Les prix sont affichés en dirhams marocains (MAD), toutes taxes comprises [À valider : régime de TVA applicable]. Le prix des plats comprend la rémunération de la Plateforme.',
      'S’y ajoutent, pour une livraison :',
      '- des frais de livraison, calculés selon la distance et l’horaire (midi, soir, nuit), plafonnés pour le client ;',
      '- le cas échéant, des frais de service.',
      'Le montant affiché avant la commande est une estimation ; le montant définitif est calculé par DiaTable au moment de la validation et affiché dans la confirmation. Le retrait sur place n’a pas de frais de livraison.',
    ] },
    { title: '3. Codes promo', body: [
      'Un code promo s’applique selon ses conditions (montant minimum, durée, Vendeurs concernés, nombre d’utilisations). Il n’est ni échangeable ni remboursable. La réduction est prise en charge par DiaTable.',
    ] },
    { title: '4. Paiement', body: [
      'Vous pouvez payer :',
      '- en espèces à la livraison ou au retrait ;',
      '- par carte bancaire en ligne, via notre prestataire de paiement sécurisé (Payzone). DiaTable ne conserve pas vos données de carte.',
    ] },
    { title: '5. Livraison et retrait', body: [
      'La livraison est assurée dans la zone desservie, affichée dans l’application (Casablanca pour le moment). Les délais affichés sont des estimations.',
      'Un code de remise peut vous être demandé à la livraison : ne le communiquez qu’au Livreur, en main propre.',
      'Si vous êtes injoignable ou absent à l’adresse indiquée, le Livreur tente de vous contacter ; la commande peut ensuite être considérée comme livrée [À valider : conditions exactes et facturation].',
      'Pour un retrait sur place, la commande vous attend chez le Vendeur une fois prête.',
    ] },
    { title: '6. Annulation', body: [
      'Vous pouvez annuler gratuitement une commande depuis l’application tant que le Vendeur n’a pas commencé sa préparation.',
      'Une fois la préparation commencée, la commande ne peut plus être annulée par le client.',
      'Le Vendeur ou DiaTable peut annuler une commande (plat épuisé, établissement fermé, adresse hors zone) ; vous en êtes informé et, si vous avez payé par carte, remboursé.',
    ] },
    { title: '7. Droit de rétractation', body: [
      'Conformément à la loi 31-08 relative à la protection du consommateur, le droit de rétractation ne s’applique pas aux denrées alimentaires périssables préparées à la demande. [À valider par le juriste : article applicable.]',
    ] },
    { title: '8. Réclamations et remboursements', body: [
      `Un problème (plat manquant, erreur, qualité, retard important) ? Signalez-le via la page Contact du site ou de l’application, ou à ${L.email}, dans les 24 heures suivant la livraison, si possible avec une photo.`,
      'Après examen, DiaTable peut proposer un remboursement total ou partiel, ou un avoir. Le remboursement d’un paiement par carte est fait sur la carte utilisée [À compléter : délai de remboursement].',
    ] },
    { title: '9. Allergies et informations sur les plats', body: [
      'Les allergènes et régimes (végétarien, halal…) sont indiqués par le Vendeur. En cas d’allergie, vérifiez la fiche du plat et précisez-la dans la note de commande ou contactez le Vendeur avant de commander.',
    ] },
    { title: '10. Litiges', body: [
      `Toute réclamation peut être adressée à ${L.email}. À défaut d’accord amiable, le litige est soumis au droit marocain et aux tribunaux de ${L.court}, sous réserve des règles protégeant le consommateur.`,
    ] },
  ],
}

// ─── English ──────────────────────────────────────────────────────────────────

const EN_NOTE = 'English translation for information only: the French version prevails.'

const MENTIONS_EN: LegalDoc = {
  id: 'mentions',
  title: 'Legal notice',
  updated: LEGAL_UPDATED.en,
  intro: `Publisher and hosting of www.diatable.com and the DiaTable app. ${EN_NOTE}`,
  sections: [
    { title: 'Publisher', body: [
      `${L.companyName}, ${L.legalForm} with a share capital of ${L.capital}.`,
      `Registered office: ${L.address}.`,
      `RC: ${L.rc} · ICE: ${L.ice} · Tax ID: ${L.taxId}.`,
      `Contact: ${L.email} · ${L.phone} (call or WhatsApp).`,
    ] },
    { title: 'Publication director', body: [L.director] },
    { title: 'Hosting', body: [
      'Website: Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, United States.',
      `Database, accounts and files: Supabase Inc., United States, ${L.dbRegion}.`,
    ] },
    { title: 'Intellectual property', body: [
      'The DiaTable brand, logo, texts, design and code of the site and app belong to the publisher. Any reproduction without written permission is prohibited.',
      'Photos, menus and descriptions published by vendors remain theirs; they allow DiaTable to display them on the platform and in its communication.',
    ] },
    { title: 'Personal data', body: [
      `Personal data processing is declared to the CNDP (Moroccan data protection authority), receipt ${L.cndp}, under law 09-08.`,
      'Details are in the privacy policy, available on the site and in the app.',
    ] },
    { title: 'Cookies', body: [
      'The site uses cookies needed for it to work and, only with your consent, audience measurement cookies (Google Analytics). You can change your choice at any time from the cookie banner.',
    ] },
  ],
}

const CGU_EN: LegalDoc = {
  id: 'cgu',
  title: 'Terms of use',
  updated: LEGAL_UPDATED.en,
  intro: `These terms govern the use of www.diatable.com and the DiaTable app (the "Platform"), published by ${L.companyName}. Creating an account or using the Platform means you accept them. ${EN_NOTE}`,
  sections: [
    { title: '1. Purpose', body: [
      'DiaTable connects customers with restaurants, home cooks and caterers offering world cuisines in Morocco ("Vendors"), and with independent drivers ("Drivers").',
      'The terms of sale of orders are in the terms of sale.',
    ] },
    { title: '2. Account', body: [
      'The Platform is for adults. Your account is personal: you are responsible for keeping your access private and for what is done with your account.',
      'The information you give (name, phone, address) must be accurate: it is used to prepare and deliver your orders.',
      'You can delete your account at any time from the app (Account) or by writing to ' + L.email + '. Some data is kept as long as the law requires (invoices, accounting).',
    ] },
    { title: '3. DiaTable’s role', body: [
      'DiaTable checks every Vendor before they go live, provides the ordering, payment, messaging and tracking tools, and organises delivery.',
      'Each Vendor remains responsible for their dishes: ingredients, hygiene, cold chain, allergen information, prices and availability.',
      '[To be confirmed by the lawyer: status of unregistered home cooks selling under the DiaTable brand, and the resulting liability.]',
    ] },
    { title: '4. Vendors and Drivers', body: [
      'Vendors and Drivers also accept their own partner terms (commission, plans, deposit, withholdings, required documents).',
      'DiaTable may refuse, suspend or remove a partner who breaks these rules or puts customers at risk.',
    ] },
    { title: '5. Acceptable use', body: [
      'In particular, you may not:',
      '- place fake orders or order without intending to pay;',
      '- publish false, abusive, discriminatory or unlawful content;',
      '- harass a Vendor, a Driver or a customer, including through messaging;',
      '- bypass the Platform to avoid fees, or try to disrupt it.',
    ] },
    { title: '6. Reviews', body: [
      'Only a customer who ordered may leave a review. Reviews must be honest and about the actual experience.',
      'DiaTable may remove a review that breaks these rules; a Vendor may reply publicly.',
    ] },
    { title: '7. Personal data', body: [
      'How your data is processed is described in the privacy policy. You have the right to access, correct and object (law 09-08), at ' + L.email + '.',
      'During a run, the Driver’s position is shared with the customer concerned. A home cook’s exact address is only given to the Driver picking up the order.',
    ] },
    { title: '8. Availability and liability', body: [
      'DiaTable does its best to keep the Platform available, without being able to guarantee it at all times (maintenance, provider outage, network).',
      'DiaTable is not liable for indirect damage or for use of the Platform contrary to these terms.',
    ] },
    { title: '9. Suspension', body: [
      'In case of serious breach (fraud, harassment, repeated non-payment), DiaTable may suspend or close an account, after informing the user except in an emergency.',
    ] },
    { title: '10. Changes', body: [
      'These terms may change. The version in force is dated at the top of the page; you are told of any important change in the app or by email.',
    ] },
    { title: '11. Governing law', body: [
      `These terms are governed by Moroccan law. Failing an amicable settlement, disputes go to the courts of ${L.court}, subject to consumer protection rules.`,
      `Contact: ${L.email} · ${L.phone}.`,
    ] },
  ],
}

const CGV_EN: LegalDoc = {
  id: 'cgv',
  title: 'Terms of sale',
  updated: LEGAL_UPDATED.en,
  intro: `These terms apply to every order placed on the DiaTable site or app. Confirming an order means you accept them. ${EN_NOTE}`,
  sections: [
    { title: '1. Order', body: [
      'An order holds dishes from a single Vendor. Before confirming, you see the dishes, options, fees and the total to pay.',
      'The order is recorded when you confirm it; you get a confirmation in the app and by email. The Vendor then confirms it according to availability.',
      'An order can be scheduled for later, on the slots offered according to the Vendor’s opening hours.',
    ] },
    { title: '2. Prices and fees', body: [
      'Prices are shown in Moroccan dirhams (MAD), all taxes included [to be confirmed: applicable VAT regime]. Dish prices include the Platform’s remuneration.',
      'For a delivery, the following are added:',
      '- a delivery fee, based on distance and time of day (lunch, evening, night), capped for the customer;',
      '- where applicable, a service fee.',
      'The amount shown before ordering is an estimate; the final amount is computed by DiaTable when you confirm and shown in the confirmation. Pickup has no delivery fee.',
    ] },
    { title: '3. Promo codes', body: [
      'A promo code applies under its own conditions (minimum amount, period, Vendors concerned, number of uses). It cannot be exchanged or refunded. The discount is paid by DiaTable.',
    ] },
    { title: '4. Payment', body: [
      'You can pay:',
      '- in cash on delivery or at pickup;',
      '- by card online, through our secure payment provider (Payzone). DiaTable does not keep your card details.',
    ] },
    { title: '5. Delivery and pickup', body: [
      'Delivery is available in the area served, shown in the app (Casablanca for now). The times shown are estimates.',
      'A handover code may be asked at delivery: only give it to the Driver, in person.',
      'If you cannot be reached or are not at the address given, the Driver tries to contact you; the order may then be considered delivered [to be confirmed: exact conditions and charging].',
      'For pickup, the order waits for you at the Vendor once ready.',
    ] },
    { title: '6. Cancellation', body: [
      'You can cancel an order for free from the app as long as the Vendor has not started preparing it.',
      'Once preparation has started, the customer can no longer cancel the order.',
      'The Vendor or DiaTable may cancel an order (dish sold out, place closed, address out of area); you are told and, if you paid by card, refunded.',
    ] },
    { title: '7. Right of withdrawal', body: [
      'Under law 31-08 on consumer protection, the right of withdrawal does not apply to perishable food prepared to order. [To be confirmed by the lawyer: applicable article.]',
    ] },
    { title: '8. Complaints and refunds', body: [
      `A problem (missing dish, mistake, quality, major delay)? Report it through the Contact page of the site or app, or to ${L.email}, within 24 hours of delivery, with a photo if possible.`,
      'After review, DiaTable may offer a full or partial refund, or a credit. A card payment is refunded to the card used [to be completed: refund time].',
    ] },
    { title: '9. Allergies and dish information', body: [
      'Allergens and diets (vegetarian, halal…) are given by the Vendor. If you have an allergy, check the dish page and mention it in the order note, or contact the Vendor before ordering.',
    ] },
    { title: '10. Disputes', body: [
      `Any complaint can be sent to ${L.email}. Failing an amicable settlement, the dispute is governed by Moroccan law and goes to the courts of ${L.court}, subject to consumer protection rules.`,
    ] },
  ],
}

const DOCS: Record<LegalLang, Record<LegalDocId, LegalDoc>> = {
  fr: { mentions: MENTIONS_FR, cgu: CGU_FR, cgv: CGV_FR },
  en: { mentions: MENTIONS_EN, cgu: CGU_EN, cgv: CGV_EN },
}

export const LEGAL_DOC_IDS: readonly LegalDocId[] = ['cgu', 'cgv', 'mentions']

export function isLegalDocId(value: unknown): value is LegalDocId {
  return value === 'mentions' || value === 'cgu' || value === 'cgv'
}

/** The document in the user's language (English for "en…", French otherwise). */
export function getLegalDoc(id: LegalDocId, language: string | null | undefined): LegalDoc {
  return DOCS[language?.startsWith('en') ? 'en' : 'fr'][id]
}
