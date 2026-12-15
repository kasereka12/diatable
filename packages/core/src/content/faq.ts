// Shared FAQ content: the web /aide page and the web chat widget read it from
// here, so the answers live in one place, in French and English.

export interface FaqEntry { q: string; a: string }
export interface FaqCategory { id: string; label: string }

type FaqContent = { categories: readonly FaqCategory[]; faqs: Record<string, FaqEntry[]> }

const FR: FaqContent = {
  categories: [
    { id: 'commander', label: 'Commander' },
    { id: 'vendeurs',  label: 'Vendeurs' },
    { id: 'paiement',  label: 'Paiement' },
    { id: 'compte',    label: 'Mon compte' },
  ],
  faqs: {
    commander: [
      { q: 'Comment trouver un restaurant ou un cuisinier ?', a: 'La page Restaurants permet de filtrer par cuisine, par ville ou par note. La page Cuisines permet de chercher par pays.' },
      { q: 'Comment passer une commande ?', a: 'Ajoutez vos plats au panier depuis la page du restaurant, puis validez votre adresse et le mode de paiement. Vous suivez ensuite la commande en direct depuis « Mes commandes ».' },
      { q: 'La livraison est-elle assurée ?', a: 'Oui, par les livreurs DiaTable ou par les livreurs du restaurant. Vous pouvez aussi choisir le retrait sur place quand le restaurant le propose. Les frais de livraison sont affichés avant de valider.' },
      { q: 'Puis-je annuler une commande ?', a: 'Oui, depuis « Mes commandes », tant que le restaurant n’a pas commencé à la préparer. Ensuite, contactez le restaurant par la messagerie.' },
      { q: 'Comment laisser un avis ?', a: 'Une fois votre commande livrée, ouvrez la page du restaurant et laissez une note. Seuls les clients livrés par ce restaurant peuvent publier un avis.' },
    ],
    vendeurs: [
      { q: 'Comment devenir vendeur sur DiaTable ?', a: 'Cliquez sur « Devenir vendeur » et remplissez le formulaire (type de cuisine, coordonnées, photos, carte). Votre profil est vérifié par l’équipe avant d’être publié.' },
      { q: 'Est-ce gratuit de s’inscrire ?', a: 'Oui, l’inscription est gratuite. Les cuisiniers à domicile (DiaTable Home Chef) versent une caution et envoient leur pièce d’identité avant d’ouvrir.' },
      { q: 'Quelles sont les offres pour les vendeurs ?', a: 'Découverte est gratuite (jusqu’à 10 plats, commission de 12 %). Pro coûte 249 MAD par mois (plats illimités, vos propres livreurs, messagerie, commission de 8 %). Premium coûte 549 MAD par mois (commission de 5 %). Le premier mois de Pro est offert dès que votre table est validée, et le paiement à l’année offre 2 mois.' },
      { q: 'Comment la commission est-elle prise ?', a: 'Elle porte sur le prix des plats de chaque commande livrée. Pour une commande payée par carte, elle est retenue avant de créditer votre solde. Pour une commande payée en espèces, elle s’ajoute à votre solde et se règle sur vos prochains paiements par carte ou directement avec DiaTable.' },
      { q: 'Combien de temps pour être validé ?', a: 'En général 24 à 48 h en jours ouvrés. Vous êtes prévenu dès que votre profil est validé.' },
      { q: 'Comment gérer ma carte ?', a: 'Depuis votre tableau de bord, section « Menu » : vous ajoutez, modifiez ou retirez des plats à tout moment.' },
      { q: 'Puis-je vendre depuis mon domicile ?', a: 'Oui. DiaTable accueille les cuisiniers à domicile, les traiteurs et les pop-ups, pas seulement les restaurants.' },
    ],
    paiement: [
      { q: 'Quels modes de paiement sont acceptés ?', a: 'Le paiement en espèces à la livraison et, selon les restaurants, le paiement par carte en ligne.' },
      { q: 'Le paiement par carte est-il sécurisé ?', a: 'Oui. Le paiement passe par YouCan Pay : DiaTable ne voit ni ne conserve vos données de carte.' },
      { q: 'Y a-t-il des frais en plus du prix des plats ?', a: 'Les frais de livraison et, le cas échéant, des frais de service. Le total exact est affiché avant que vous validiez.' },
    ],
    compte: [
      { q: 'Comment créer un compte ?', a: 'Cliquez sur « S’inscrire », entrez votre e-mail et choisissez un mot de passe. Vous pouvez aussi vous connecter avec Google.' },
      { q: 'J’ai oublié mon mot de passe.', a: 'Sur la page de connexion, cliquez sur « Mot de passe oublié ». Vous recevrez un lien de réinitialisation par e-mail.' },
      { q: 'Comment modifier mes informations ?', a: 'Dans « Mon profil », vous pouvez modifier votre nom, votre photo et vos coordonnées.' },
      { q: 'Comment supprimer mon compte ?', a: 'Depuis l’application (Paramètres > Supprimer mon compte) ou en nous écrivant depuis la page Contact. Le compte et ses données sont supprimés.' },
    ],
  },
}

const EN: FaqContent = {
  categories: [
    { id: 'commander', label: 'Ordering' },
    { id: 'vendeurs',  label: 'Vendors' },
    { id: 'paiement',  label: 'Payment' },
    { id: 'compte',    label: 'My account' },
  ],
  faqs: {
    commander: [
      { q: 'How do I find a restaurant or a cook?', a: 'The Restaurants page lets you filter by cuisine, city or rating. The Cuisines page lets you browse by country.' },
      { q: 'How do I place an order?', a: 'Add dishes to your cart from the restaurant page, then confirm your address and payment method. You then follow the order live from "My orders".' },
      { q: 'Do you deliver?', a: 'Yes, through DiaTable drivers or the restaurant’s own drivers. You can also choose pickup when the restaurant offers it. Delivery fees are shown before you confirm.' },
      { q: 'Can I cancel an order?', a: 'Yes, from "My orders", as long as the restaurant has not started preparing it. After that, contact the restaurant through messages.' },
      { q: 'How do I leave a review?', a: 'Once your order is delivered, open the restaurant page and leave a rating. Only customers who received an order from that restaurant can post a review.' },
    ],
    vendeurs: [
      { q: 'How do I become a vendor on DiaTable?', a: 'Click "Become a vendor" and fill in the form (cuisine, contact details, photos, menu). Our team checks your profile before it goes live.' },
      { q: 'Is it free to sign up?', a: 'Yes, signing up is free. Home cooks (DiaTable Home Chef) pay a deposit and send their ID before opening.' },
      { q: 'What plans are there for vendors?', a: 'Starter is free (up to 10 dishes, 12% commission). Pro costs 249 MAD a month (unlimited dishes, your own drivers, messaging, 8% commission). Premium costs 549 MAD a month (5% commission). Your first month of Pro is free once your table is approved, and paying yearly gives you 2 months free.' },
      { q: 'How is the commission taken?', a: 'It applies to the dish prices of each delivered order. For a card payment it is kept back before your balance is credited. For a cash payment it is added to your balance and settled from your next card payments or directly with DiaTable.' },
      { q: 'How long does approval take?', a: 'Usually 24 to 48 business hours. You are notified as soon as your profile is approved.' },
      { q: 'How do I manage my menu?', a: 'From your dashboard, "Menu" section: add, edit or remove dishes at any time.' },
      { q: 'Can I sell from home?', a: 'Yes. DiaTable welcomes home cooks, caterers and pop-ups, not only restaurants.' },
    ],
    paiement: [
      { q: 'Which payment methods are accepted?', a: 'Cash on delivery and, depending on the restaurant, online card payment.' },
      { q: 'Is card payment secure?', a: 'Yes. Payments go through YouCan Pay: DiaTable never sees or stores your card details.' },
      { q: 'Are there fees on top of the dish prices?', a: 'Delivery fees and, where applicable, a service fee. The exact total is shown before you confirm.' },
    ],
    compte: [
      { q: 'How do I create an account?', a: 'Click "Sign up", enter your email and choose a password. You can also sign in with Google.' },
      { q: 'I forgot my password.', a: 'On the sign-in page, click "Forgot password". You will receive a reset link by email.' },
      { q: 'How do I change my details?', a: 'In "My profile" you can change your name, photo and contact details.' },
      { q: 'How do I delete my account?', a: 'From the app (Settings > Delete my account) or by writing to us from the Contact page. The account and its data are deleted.' },
    ],
  },
}

/** FAQ content in the given language ('en…' gives English, anything else French). */
export function getFaq(lang?: string | null): FaqContent {
  return lang?.startsWith('en') ? EN : FR
}

// French content, kept for existing imports.
export const FAQ_CATEGORIES = FR.categories
export const FAQS = FR.faqs
