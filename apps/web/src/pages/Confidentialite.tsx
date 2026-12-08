import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'

// Politique de confidentialité, publique (lien demandé par l'App Store et
// Google Play, et accessible depuis l'app : Paramètres). Contenu aligné sur
// ce que le site et l'app collectent réellement.
// À COMPLÉTER PAR LE PROPRIÉTAIRE AVANT PUBLICATION DANS LES STORES :
// raison sociale exacte, adresse du siège, numéro RC / ICE et numéro de
// récépissé de la déclaration à la CNDP (section 1).

const UPDATED = '6 décembre 2026'
const CONTACT = 'contact@datable.ma'

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-28">
      <h2 id={`${id}-t`} className="font-serif text-2xl font-bold text-dark mt-12 mb-4">{title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-[#3f3f46]">{children}</div>
    </section>
  )
}

const TOC = [
  ['responsable', 'Qui sommes-nous'],
  ['donnees', 'Les données que nous utilisons'],
  ['finalites', 'Pourquoi nous les utilisons'],
  ['destinataires', 'Qui y a accès'],
  ['transferts', 'Hébergement et transferts'],
  ['conservation', 'Combien de temps nous les gardons'],
  ['droits', 'Vos droits'],
  ['permissions', 'Position, notifications et appareil'],
  ['securite', 'Sécurité'],
  ['mineurs', 'Mineurs'],
  ['modifications', 'Modifications'],
] as const

export default function Confidentialite() {
  return (
    <>
      <PageHero eyebrow="Légal" title="Politique de confidentialité" subtitle={`Dernière mise à jour : ${UPDATED}`} />
      <main style={{ backgroundColor: '#f7f2ea' }}>
        <div className="mx-auto max-w-3xl px-5 py-12 md:py-16">
          <p className="text-[16px] leading-relaxed text-[#3f3f46]">
            Cette politique explique quelles données personnelles DiaTable utilise quand vous utilisez le site
            diatable.ma ou l'application mobile DiaTable, pourquoi, avec qui elles sont partagées et comment
            exercer vos droits. Elle s'applique aux clients, aux vendeurs (restaurants et cuisiniers à domicile)
            et aux livreurs. Elle est établie conformément à la loi n° 09-08 relative à la protection des
            personnes physiques à l'égard du traitement des données à caractère personnel.
          </p>

          <nav aria-label="Sommaire" className="mt-8 rounded-2xl bg-[#f4f4f5] p-5">
            <p className="text-sm font-bold text-dark mb-2">Sommaire</p>
            <ol className="grid gap-1 sm:grid-cols-2 text-sm">
              {TOC.map(([id, label], i) => (
                <li key={id}><a href={`#${id}`} className="text-[#c5611a] hover:underline">{i + 1}. {label}</a></li>
              ))}
            </ol>
          </nav>

          <Section id="responsable" title="1. Qui sommes-nous">
            <p>
              Le responsable du traitement est DiaTable, plateforme de mise en relation entre clients, restaurants
              et cuisiniers à domicile de la diaspora, et livreurs, basée à Casablanca, Maroc.
            </p>
            <p>Pour toute question sur vos données : <a className="text-[#c5611a] underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
          </Section>

          <Section id="donnees" title="2. Les données que nous utilisons">
            <p><strong>Tous les utilisateurs</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Compte : nom, adresse e-mail et/ou numéro de téléphone, mot de passe (enregistré chiffré, nous ne le voyons jamais), rôle (client, vendeur, livreur).</li>
              <li>Messages échangés dans la messagerie DiaTable, avis et notes que vous publiez.</li>
              <li>Notifications reçues et, si vous les acceptez sur l'app, l'identifiant technique de votre téléphone pour les notifications.</li>
              <li>Données techniques nécessaires au fonctionnement et à la sécurité : journaux de connexion, adresse IP, type d'appareil, compteurs anti-abus.</li>
            </ul>
            <p><strong>Clients</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Adresse de livraison et sa position (latitude, longitude), adresses que vous choisissez d'enregistrer, consignes de livraison.</li>
              <li>Commandes : plats, options, montants, mode de paiement, heure souhaitée, code promo utilisé, code de remise de la commande.</li>
              <li>Restaurants mis en favoris, notes données aux livreurs.</li>
            </ul>
            <p><strong>Vendeurs</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Informations de la table : nom, adresse, position, horaires, téléphone, photos, carte et prix.</li>
              <li>Coordonnées bancaires (RIB, banque, titulaire) pour le versement des sommes dues.</li>
            </ul>
            <p><strong>Livreurs</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Identité et contact, véhicule (type, marque, immatriculation), numéro et photo du permis, photos du véhicule.</li>
              <li>Position de votre téléphone pendant que vous êtes disponible et pendant une course en cours, y compris lorsque l'app est en arrière-plan.</li>
              <li>Courses effectuées, sommes encaissées, notes reçues des clients.</li>
            </ul>
            <p>
              Le paiement par carte, lorsqu'il est proposé, est traité par notre prestataire de paiement : DiaTable
              ne reçoit ni ne conserve le numéro de votre carte.
            </p>
          </Section>

          <Section id="finalites" title="3. Pourquoi nous les utilisons">
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Fournir le service</strong> (exécution du contrat) : créer votre compte, passer et préparer les commandes, calculer les frais et délais de livraison, attribuer les courses, suivre la livraison, remettre la commande avec un code, gérer les paiements et les reversements.</li>
              <li><strong>Vous tenir informé</strong> : notifications de suivi de commande, messages, rappels pour les commandes programmées.</li>
              <li><strong>Sécurité et prévention des abus</strong> (intérêt légitime) : vérification du téléphone, limitation des tentatives, contrôle des dossiers livreurs et vendeurs, traitement des signalements.</li>
              <li><strong>Améliorer DiaTable</strong> (intérêt légitime) : statistiques d'usage agrégées, par exemple le nombre de consultations d'une table.</li>
              <li><strong>Obligations légales</strong> : comptabilité et réponses aux autorités compétentes.</li>
            </ul>
            <p>Nous ne vendons pas vos données et ne les utilisons pas pour de la publicité ciblée par des tiers.</p>
          </Section>

          <Section id="destinataires" title="4. Qui y a accès">
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Le vendeur</strong> de votre commande : votre prénom/nom, le contenu de la commande, vos consignes et, pour un retrait, votre téléphone.</li>
              <li><strong>Le livreur</strong> de votre commande : votre nom, votre adresse et votre téléphone, uniquement pour la course en cours (il ne voit pas le code de remise).</li>
              <li><strong>Le client</strong> d'une commande : le prénom du livreur et sa position pendant la course.</li>
              <li><strong>Le public</strong> : les informations des tables (nom, adresse, carte, photos) et les avis publiés, avec le prénom de leur auteur.</li>
              <li><strong>L'équipe DiaTable</strong>, dans la limite de ses missions (assistance, validation des dossiers, litiges).</li>
              <li>
                <strong>Nos prestataires techniques</strong>, qui agissent pour notre compte : Supabase (base de données,
                comptes, stockage des fichiers), Vercel (hébergement du site), Twilio (envoi des codes de connexion par
                SMS ou WhatsApp), Expo (acheminement des notifications de l'app), Google Maps et Plans d'Apple (cartes et
                calcul des distances), YouCan Pay (paiement par carte, lorsqu'il est proposé).
              </li>
              <li><strong>Les autorités</strong>, lorsque la loi l'exige.</li>
            </ul>
          </Section>

          <Section id="transferts" title="5. Hébergement et transferts">
            <p>
              Certains de nos prestataires hébergent ou traitent des données en dehors du Maroc, notamment dans
              l'Union européenne et aux États-Unis. Ces transferts sont limités à ce qui est nécessaire au service,
              encadrés par les engagements contractuels de ces prestataires et effectués dans le respect des
              articles 43 et 44 de la loi n° 09-08.
            </p>
          </Section>

          <Section id="conservation" title="6. Combien de temps nous les gardons">
            <ul className="list-disc pl-5 space-y-1">
              <li>Compte, adresses enregistrées, favoris, messages : tant que votre compte existe ; supprimés lorsque vous supprimez votre compte.</li>
              <li>Commandes et données de facturation : conservées le temps imposé par les obligations comptables et fiscales ; après suppression du compte, elles ne sont plus rattachées à votre nom.</li>
              <li>Position des livreurs : la dernière position connue est mise à jour pendant l'activité ; elle n'est pas conservée sous forme d'historique de trajets.</li>
              <li>Documents des livreurs : pendant la durée de l'activité, puis supprimés avec le compte.</li>
              <li>Journaux techniques et compteurs anti-abus : quelques semaines au plus.</li>
            </ul>
          </Section>

          <Section id="droits" title="7. Vos droits">
            <p>
              Conformément à la loi n° 09-08, vous disposez d'un droit d'accès, de rectification et d'opposition,
              pour des motifs légitimes, au traitement de vos données.
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Modifier votre nom : dans l'app, Profil → Mon compte, ou sur le site, dans votre profil.</li>
              <li>
                <strong>Supprimer votre compte</strong> : dans l'app, Profil → Mon compte → Supprimer mon compte. La
                suppression est immédiate, sauf si une commande ou une course est en cours.
              </li>
              <li>Pour toute autre demande : <a className="text-[#c5611a] underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>. Nous répondons dans un délai raisonnable et au plus tard dans les délais prévus par la loi.</li>
            </ul>
            <p>
              Vous pouvez également adresser une réclamation à la Commission Nationale de contrôle de la protection
              des Données à caractère Personnel (CNDP) : <a className="text-[#c5611a] underline" href="https://www.cndp.ma" target="_blank" rel="noreferrer">www.cndp.ma</a>.
            </p>
          </Section>

          <Section id="permissions" title="8. Position, notifications et appareil">
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Position (clients)</strong> : utilisée, si vous l'autorisez, pour vérifier que nous livrons chez vous et remplir votre adresse. Vous pouvez saisir l'adresse à la main à la place.</li>
              <li><strong>Position en arrière-plan (livreurs)</strong> : utilisée uniquement pendant une course en cours, pour que la table et le client suivent la livraison ; le partage s'arrête à la remise de la commande.</li>
              <li><strong>Notifications</strong> : suivi des commandes, nouvelles commandes pour les vendeurs, courses proposées aux livreurs. Désactivables dans les réglages de votre téléphone.</li>
              <li><strong>Appareil photo et photos</strong> : uniquement pour joindre les documents du dossier livreur.</li>
              <li><strong>Sur votre téléphone seulement</strong> : certaines préférences restent sur l'appareil et ne nous sont pas envoyées (pays d'origine choisi, thème clair ou sombre, langue, contenu du panier).</li>
            </ul>
          </Section>

          <Section id="securite" title="9. Sécurité">
            <p>
              Les échanges sont chiffrés (HTTPS). L'accès aux données est limité par des règles qui ne laissent
              chacun voir que ce qui le concerne ; les documents des livreurs sont stockés dans un espace privé et
              ne sont lisibles que par le livreur et l'équipe DiaTable. Aucun système n'étant infaillible, nous vous
              invitons à choisir un mot de passe solide et à ne pas le partager.
            </p>
          </Section>

          <Section id="mineurs" title="10. Mineurs">
            <p>DiaTable s'adresse aux personnes majeures. Nous ne collectons pas sciemment de données concernant des mineurs.</p>
          </Section>

          <Section id="modifications" title="11. Modifications">
            <p>
              Nous pouvons mettre à jour cette politique. La date de dernière mise à jour figure en haut de la page ;
              en cas de changement important, nous vous en informerons dans l'app ou par e-mail.
            </p>
          </Section>

          <p className="mt-12 text-sm text-[#71717a]">
            Une question ? <Link to="/aide" className="text-[#c5611a] underline">Centre d'aide</Link> ou{' '}
            <a className="text-[#c5611a] underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </div>
      </main>
    </>
  )
}
