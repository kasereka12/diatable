import type { PartnerRole } from '../api/partnerTrust'

/**
 * Rules the partner accepts (provisional text, to be replaced by the
 * owner's). When the text changes, the admin raises the rules version
 * (driver_terms_version / homecook_terms_version) and everyone accepts
 * again at their next opening of the app or the dashboard.
 */
export interface PartnerRules {
  title: string
  intro: string
  rules: string[]
  sanctionsTitle: string
  sanctions: string[]
  accept: string
}

const DRIVER_FR: PartnerRules = {
  title: 'Règles du livreur',
  intro: 'À accepter avant votre première course, et à chaque mise à jour.',
  rules: [
    'Livrer uniquement à moto, avec un casque, en respectant le code de la route.',
    'Remettre les commandes dans l’ordre reçu, avec le code du client.',
    'Ne jamais ouvrir un sac ni toucher aux plats.',
    'Reverser l’argent encaissé dans les délais fixés par DiaTable.',
    'Rester poli avec les clients et les vendeurs ; ne pas les contacter en dehors d’une course.',
    'Ne pas accepter une course pour l’abandonner ensuite.',
  ],
  sanctionsTitle: 'En cas de manquement',
  sanctions: [
    '2 % de la caution est retenu à chaque faute constatée, avec le motif.',
    'Si la caution passe sous le minimum, il faut la compléter pour reprendre les courses.',
    'Les fautes graves ou répétées entraînent la suspension du compte.',
  ],
  accept: 'J’ai lu et j’accepte les règles du livreur DiaTable.',
}

const HOMECOOK_FR: PartnerRules = {
  title: 'Règles de qualité DiaTable Home Chef',
  intro: 'À accepter avant d’ouvrir votre table, et à chaque mise à jour.',
  rules: [
    'Cuisiner dans une cuisine propre, avec les mains lavées et les cheveux attachés ou couverts.',
    'Utiliser des produits frais et respecter la chaîne du froid (viandes, poissons, laitages).',
    'Ne jamais resservir un plat préparé un autre jour sans le dire.',
    'Déclarer les allergènes de chaque plat dans votre carte.',
    'Remettre les plats dans des emballages propres et fermés.',
    'Respecter les quantités et les photos annoncées sur votre carte.',
  ],
  sanctionsTitle: 'En cas de problème',
  sanctions: [
    'Intoxication alimentaire confirmée : 40 % de la caution est retenu.',
    'Deuxième intoxication : le compte est suspendu.',
    'Autres manquements : retenue décidée par l’équipe DiaTable, avec le motif.',
  ],
  accept: 'J’ai lu et j’accepte les règles de qualité DiaTable Home Chef.',
}

const DRIVER_EN: PartnerRules = {
  title: 'Driver rules',
  intro: 'To accept before your first run, and after each update.',
  rules: [
    'Deliver by motorbike only, with a helmet, following the highway code.',
    'Hand over orders in the order received, with the customer’s code.',
    'Never open a bag or touch the food.',
    'Pay back the cash collected within the time set by DiaTable.',
    'Stay polite with customers and vendors; do not contact them outside a run.',
    'Do not accept a run to drop it afterwards.',
  ],
  sanctionsTitle: 'If a rule is broken',
  sanctions: [
    '2% of the deposit is withheld for each fault, with the reason.',
    'Below the minimum deposit, top it up to take runs again.',
    'Serious or repeated faults lead to suspension.',
  ],
  accept: 'I have read and accept the DiaTable driver rules.',
}

const HOMECOOK_EN: PartnerRules = {
  title: 'DiaTable Home Chef quality rules',
  intro: 'To accept before opening your table, and after each update.',
  rules: [
    'Cook in a clean kitchen, with washed hands and hair tied or covered.',
    'Use fresh products and keep the cold chain (meat, fish, dairy).',
    'Never serve a dish cooked another day without saying so.',
    'Declare the allergens of each dish on your menu.',
    'Hand over the food in clean, closed packaging.',
    'Match the quantities and photos shown on your menu.',
  ],
  sanctionsTitle: 'If something goes wrong',
  sanctions: [
    'Confirmed food poisoning: 40% of the deposit is withheld.',
    'Second food poisoning: the account is suspended.',
    'Other faults: retention decided by the DiaTable team, with the reason.',
  ],
  accept: 'I have read and accept the DiaTable Home Chef quality rules.',
}

export function partnerRules(role: PartnerRole, lang: string): PartnerRules {
  const en = lang.startsWith('en')
  if (role === 'driver') return en ? DRIVER_EN : DRIVER_FR
  return en ? HOMECOOK_EN : HOMECOOK_FR
}

/** Retention presets for the admin. */
export const RETENTION_PRESETS: Record<PartnerRole, { code: string; label: string; pct: number }[]> = {
  driver: [{ code: 'fault', label: 'Faute du livreur', pct: 2 }],
  homecook: [
    { code: 'food_poisoning', label: 'Intoxication alimentaire', pct: 40 },
    { code: 'fault', label: 'Autre manquement', pct: 2 },
  ],
}
