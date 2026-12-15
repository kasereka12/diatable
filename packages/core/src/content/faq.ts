// Shared FAQ content: the web /aide page, the web chat widget and the mobile
// FAQ screen all read it from here, so the answers live in one place.

export interface FaqEntry { q: string; a: string }

export const FAQ_CATEGORIES = [
  { id: 'commander', label: 'Commander' },
  { id: 'vendeurs',  label: 'Vendeurs' },
  { id: 'paiement',  label: 'Paiement' },
  { id: 'compte',    label: 'Mon compte' },
] as const

export const FAQS: Record<string, FaqEntry[]> = {
  commander: [
    { q: 'Comment trouver un restaurant ou un cuisinier ?', a: 'Utilisez la page Restaurants pour filtrer par cuisine, ville ou note. Vous pouvez aussi passer par la page Cuisines pour naviguer par pays.' },
    { q: 'Comment contacter un vendeur ?', a: 'Sur la fiche de chaque restaurant, vous trouverez le numéro de téléphone, WhatsApp et un formulaire de contact. Les vendeurs répondent généralement sous 2h.' },
    { q: 'Les commandes sont-elles livrées à domicile ?', a: 'Cela dépend du vendeur. Certains proposent la livraison, d\'autres uniquement le retrait sur place ou la réservation de table. Les options disponibles sont indiquées sur chaque fiche.' },
    { q: 'Puis-je annuler une commande ?', a: 'L\'annulation se fait directement avec le vendeur. Contactez-le dès que possible via WhatsApp ou téléphone. DiaTable n\'intervient pas dans la gestion des commandes.' },
    { q: 'Comment laisser un avis ?', a: 'Après votre commande, rendez-vous sur la fiche du restaurant et cliquez sur "Laisser un avis". Vous devez être connecté à votre compte.' },
  ],
  vendeurs: [
    { q: 'Comment devenir vendeur sur DiaTable ?', a: 'Cliquez sur "Devenir vendeur" depuis le menu ou votre profil. Remplissez le formulaire en 5 étapes (type de cuisine, coordonnées, photos, menu). Votre profil est examiné sous 48h.' },
    { q: 'Est-ce gratuit de s\'inscrire ?', a: 'Oui, l\'inscription est entièrement gratuite et l\'offre Découverte ne coûte rien. En plus, votre premier mois en Pro est offert dès que votre table est validée.' },
    { q: 'Combien de temps pour être validé ?', a: 'Notre équipe examine les nouveaux profils sous 24 à 48h en jours ouvrés. Vous recevez un email de confirmation une fois validé.' },
    { q: 'Comment gérer mon menu ?', a: 'Depuis votre tableau de bord vendeur, section "Menu", vous pouvez ajouter, modifier ou supprimer des plats à tout moment.' },
    { q: 'Puis-je vendre depuis mon domicile ?', a: 'Absolument. DiaTable accueille les cuisiniers à domicile, les traiteurs et les pop-ups, pas seulement les restaurants.' },
  ],
  paiement: [
    { q: 'Quels modes de paiement sont acceptés ?', a: 'Le règlement se fait directement avec le vendeur : espèces, virement ou paiement mobile selon ce que propose chaque vendeur. Les options sont indiquées sur leur fiche.' },
    { q: 'DiaTable prend-il des commissions ?', a: 'Oui, un pourcentage du prix des plats de chaque commande livrée : 12 % avec l\'offre Découverte, 8 % en Pro et 5 % en Premium. Pour une commande payée par carte, elle est retenue avant de créditer votre solde. Pour une commande payée en espèces, elle s\'ajoute à votre solde et se règle sur vos prochains paiements par carte ou directement avec DiaTable.' },
    { q: 'Y a-t-il des frais d\'abonnement ?', a: 'L\'offre Découverte est gratuite (jusqu\'à 10 plats, livraison par les livreurs DiaTable). L\'offre Pro coûte 249 MAD par mois (plats illimités, vos propres livreurs, messagerie) et l\'offre Premium 549 MAD par mois. En payant à l\'année, 2 mois sont offerts.' },
  ],
  compte: [
    { q: 'Comment créer un compte ?', a: 'Cliquez sur "S\'inscrire" dans la barre de navigation. Choisissez votre rôle (client ou vendeur), entrez votre email et créez votre mot de passe. Vous pouvez aussi vous connecter avec Google.' },
    { q: 'J\'ai oublié mon mot de passe.', a: 'Sur la page de connexion, cliquez sur "Mot de passe oublié". Vous recevrez un lien de réinitialisation par email dans quelques minutes.' },
    { q: 'Comment modifier mes informations personnelles ?', a: 'Rendez-vous dans "Mon profil" (icône utilisateur en haut à droite), onglet "Paramètres". Vous pouvez y modifier votre nom, photo et coordonnées.' },
    { q: 'Comment supprimer mon compte ?', a: 'Contactez-nous à hello@datable.ma avec la demande de suppression. Votre compte sera supprimé sous 72h conformément au RGPD.' },
  ],
}
