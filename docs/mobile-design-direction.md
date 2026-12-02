# DiaTable mobile — direction design

> Statut : direction **Net** retenue le 1er décembre 2026 (sections 3 et 5). Les sections 1 et 2 (recherche) restent valables.
> Portée : app mobile Expo (client + livreur). Le web n'est pas concerné.
> Date : 30 novembre 2026.

Ce document fixe ce qu'on reprend des apps de livraison de référence, ce qu'on refuse, et les règles concrètes qui donnent à DiaTable sa propre identité. Il sert de base au thème typé (`apps/mobile/src/theme`) et à l'écran Accueil.

---

## 0. Méthode et limites de la recherche

Sources consultées : billets officiels (Uber, Glovo), fiches App Store, design system public de Deliveroo, benchmarks Baymard, études de cas UX, presse marocaine (Medias24, le360, Morocco World News).

Ce qui n'a **pas** pu être consulté en direct :

- **Mobbin** demande un compte.
- Plusieurs études de cas **Medium / uxdesign.cc** (Glovo, Uber Eats, DoorDash) renvoient une erreur 403 aux lecteurs automatiques.
- Les annotations **Baymard** sont réservées aux abonnés : seuls les titres sont visibles.
- La fiche App Store de **Yassir Express** renvoie une erreur 404 pour la région consultée.
- La page « bars » du design system Deliveroo renvoie désormais une erreur 404. Son contenu est connu par l'extrait indexé.

Conséquence : chaque constat ci-dessous porte l'une de ces deux mentions.

- **[source]** : appuyé par une page lue, avec le lien.
- **[observation]** : connaissance de l'interface publique de l'app, pas vérifiée sur une capture pendant cette recherche. À confirmer sur un téléphone si un choix en dépend.

Avant de figer l'écran Restaurant (étape suivante), une session de 30 minutes avec Glovo et Yassir installés sur un téléphone marocain vaudra mieux que toute recherche en ligne.

---

## 1. Ce qu'on retient, app par app

### Uber Eats

| Pattern | Pourquoi on le reprend | Statut |
|---|---|---|
| Raccourcis de catégories en tête d'accueil (cuisines, types de commerce) | Accès en un geste à l'intention la plus fréquente : « je veux du X » | [source] annonce « Arriving now: the new Uber Eats » |
| Rangées éditoriales nommées (« Hidden Gems », « Family Favorites ») | Une rangée avec un titre fort raconte quelque chose ; une grille anonyme, non | [source] même annonce |
| « Commander à nouveau » en un geste | Réduit la friction des clients réguliers. Pour plus tard, une fois les commandes branchées | [source] même annonce |
| Suivi en étapes nommées : confirmation, préparation, trajet, retrait, livraison | L'attente est plus supportable quand elle est découpée et nommée | [source] « Refreshing the Eats experience » (2019) |
| Explication explicite des retards et annulations | La confiance se perd sur l'imprévu, pas sur le délai lui-même | [source] même billet |
| Carte restaurant : grande photo, nom, puis une seule ligne de méta (note, délai, frais) | Lisible d'un coup d'œil ; la photo vend, le texte rassure | [observation] |
| Skeletons qui reprennent la forme exacte du contenu | Le chargement ne fait pas sauter la mise en page | [source] LogRocket sur les skeletons de l'app Uber |

Sources :
- https://www.uber.com/us/en/newsroom/arriving-now-the-new-uber-eats/
- https://www.uber.com/us/en/newsroom/eatsredesign/
- https://baymard.com/homepage-and-category-usability/benchmark/page-types/homepage/18358-uber-eats (annotations réservées aux abonnés)
- https://blog.logrocket.com/ux-design/skeleton-loading-screen-design

### Glovo (leader au Maroc)

| Pattern | Pourquoi on le reprend | Statut |
|---|---|---|
| Accueil minimal : barre de recherche, puis une rangée de catégories | Le client marocain arrive souvent avec une envie précise. La recherche doit être la première chose à portée du pouce | [source] étude « An X-ray of the Glovo app » (extrait indexé ; page complète inaccessible) |
| Catégories simplifiées, peu nombreuses | Au-delà de 6 à 8 choix visibles, le temps de décision grimpe (loi de Hick) | [source] communiqué Glovo sur la refonte + UX Planet |
| Carrousels contextuels (« Tendance », « Petit budget ») pour les indécis | On donne une porte d'entrée à ceux qui n'ont pas d'idée | [source] ESM Magazine sur la personnalisation Glovo |
| Pourboire en pourcentage, mémorisé | Hors périmètre de l'étape 2 ; noté pour le checkout | [source] « Glovo App 2023: Top 5 upgrades » |
| Suivi de commande en Live Activity (écran verrouillé) | Cible pour le suivi livreur, plus tard | [source] même article |
| Paiement : carte, espèces, bons ; espèces clairement proposées | Au Maroc, le paiement à la livraison reste la norme | [source] fiche App Store Glovo + presse (section 4) |

Sources :
- https://bootcamp.uxdesign.cc/an-x-ray-of-the-glovo-app-to-understand-its-user-experience-61e4c44aed6c (page complète inaccessible, 403)
- https://about.glovoapp.com/press/glovo-redesigns-app-for-personalized-experience
- https://about.glovoapp.com/stories/glovo-app-2023-top-5-upgrades-redefining-user-experience
- https://www.esmmagazine.com/index.php/technology/glovo-adds-new-personalisation-features-to-its-app-305153
- https://apps.apple.com/app/id951812684
- https://uxplanet.org/ui-ux-case-study-for-the-restaurant-app-6657f033922f/

### Yassir (Yassir Express)

Les sources publiques sur l'interface sont pauvres. Ce qu'on en tire, c'est surtout **ce qu'il faut éviter**, d'après les avis utilisateurs :

| Constat | Leçon pour DiaTable | Statut |
|---|---|---|
| Bouton retour difficile à atteindre dans la partie repas | Retour toujours en haut à gauche (en haut à droite en arabe), cible de 44 pt minimum, et geste de balayage conservé | [source] avis Trustpilot |
| Estimations de délai qui changent sans arrêt | Afficher une **fourchette** honnête (« 25–35 min »), jamais un chiffre unique qui recule | [source] avis App Store / Trustpilot |
| Super-app : la nourriture est un service parmi d'autres | DiaTable n'en fait qu'une chose ; l'accueil peut aller droit au repas, sans grille de services | [source] fiche App Store Yassir |

Sources :
- https://apps.apple.com/gb/app/yassir-express/id1470726498
- https://ca.trustpilot.com/review/yassir.com

### Deliveroo

| Pattern | Pourquoi on le reprend | Statut |
|---|---|---|
| Onglets de catégories qui deviennent collants dans l'en-tête au défilement, balayables horizontalement | Le menu d'un restaurant est long ; on doit toujours savoir où l'on est et pouvoir sauter | [source] design system Deliveroo, composant « bars » (extrait indexé) |
| Onglets pour naviguer entre les **sections** d'un écran, contrôle segmenté pour changer de **type de vue** | Règle claire qu'on applique telle quelle (le filtre Restaurants / Fait maison est un contrôle segmenté) | [source] même page |
| En-tête fixe sobre | Le contenu défile, la navigation reste | [source] même page |

Sources :
- https://design.deliveroo.net/components/pds/bars (404 aujourd'hui, extrait indexé)
- https://baymard.com/ecommerce-design-examples/food-menu/18417-deliveroo

### DoorDash

| Pattern | Pourquoi on le reprend | Statut |
|---|---|---|
| Plats visibles tout de suite sur la fiche restaurant, sans navigation profonde | 5 utilisateurs interrogés sur 5 se plaignaient de la navigation dans le menu | [source] étude de cas uxdesign.cc (extrait indexé) |
| Design system unique (Prism) partagé entre iOS, Android et web, avec thèmes | Même logique que nos tokens dans `@diatable/core` | [source] blog d'ingénierie DoorDash |

Sources :
- https://uxdesign.cc/doordash-redesign-a-ux-case-study-559370cac697 (page complète inaccessible)
- https://careersatdoordash.com/blog/design-language-system-theming/
- https://baymard.com/ecommerce-design-examples/food-menu/18326-doordash

### Talabat et Careem Food

Aucune étude de conception officielle trouvée. Ce qu'on retient pour l'**arabe** (prévu plus tard) :

- Inverser toute la mise en page en RTL, y compris les chevrons et l'ordre des rangées.
- Ne pas mettre d'italique en arabe et limiter le gras, qui nuit à la lisibilité.
- Les mots arabes sont souvent plus courts : prévoir des libellés de longueur variable.

Sources :
- https://fulcrum.rocks/blog/how-to-create-a-right-to-left-delivery-app
- https://uxdesign.cc/mobile-app-design-for-right-to-left-languages-57c63f136749
- https://apps.apple.com/app/id451001072 (Talabat)
- https://monstar-lab.com/americas/work/careem-scales-food-delivery-app

### Panier flottant (pattern transversal)

Une barre en bas d'écran, qui apparaît au premier ajout. Elle affiche le **nombre d'articles, le total et une seule action** (« Voir le panier ») et ne masque jamais le dernier élément de la liste. Sur l'écran panier, le bouton de validation est l'élément le plus visible.

Sources :
- https://www.ryviu.com/blog/how-to-design-a-floating-cart
- https://www.justinmind.com/ui-design/shopping-cart
- https://baymard.com/checkout-usability/benchmark/step-type/cart/18113-uber-eats

---

## 2. Ce qu'on évite

1. **Les codes visuels des autres** : ni le jaune de Glovo, ni le noir et vert d'Uber, ni le turquoise de Deliveroo, ni le orange de Talabat. Aucun logo, aucune illustration, aucune mascotte reprise.
2. **Le look « généré »** : dégradés violets ou bleus, cartes blanches arrondies avec ombre portée partout, glassmorphism, emojis en guise d'icônes, police système sans raison.
3. **Les dégradés par cuisine du site web** (`grad-senegal`, `grad-syrian`, etc., dont des violets et des bleus). Sur mobile, un restaurant sans photo reçoit un visuel de marque (section 3.6), pas un dégradé.
4. **Les drapeaux en emoji** (`restaurants.flag`). L'origine s'affiche en texte (section 3.1).
5. **Le délai en chiffre unique** qui recule. On affiche toujours une fourchette.
6. **Les frais de livraison inventés.** Ils sont calculés à la distance, au checkout. La carte restaurant ne les affiche donc pas tant qu'on n'a pas l'adresse du client.
7. **Les bannières promotionnelles plein écran** et les pop-ups à l'ouverture.
8. **Les spinners centrés** sur un écran vide. On utilise des skeletons à la forme du contenu, ou rien si la réponse arrive en moins de 300 ms.
9. **Le texte de remplissage** (« Lorem », « Bienvenue ! »). Chaque texte dit quelque chose d'utile.

---

## 3. La direction retenue : « Net » (1er décembre 2026)

La première direction, qui transposait l'identité du site (papier crème, bois, Playfair, filets), a été **refusée** : l'app mobile n'a pas à ressembler au site. Trois pistes ont été présentées sous forme de maquettes cliquables (Net, Majorelle, Nuit) ; **Net** a été choisie.

Net, c'est : fond blanc, beaucoup d'air, une typographie grasse et compacte, la photo et le prix d'abord, **une seule couleur d'accent** pour tout ce qui se touche. Ce sont les usages des apps de livraison que les gens connaissent, sans reprendre leurs couleurs ni leur identité.

### 3.1 Couleurs (rôles, `apps/mobile/src/theme/colors.ts`)

| Rôle | Valeur | Usage |
|---|---|---|
| `background` | `#ffffff` | fond des écrans |
| `surface` | `#f2f2f3` | recherche, puces, champs, fonds d'image, piste du contrôle segmenté |
| `line` | `#ececee` | filets |
| `ink` | `#121212` | texte principal, onglet actif |
| `inkSecondary` | `#4a4a4a` | texte secondaire |
| `inkMuted` | `#6b6b6b` | méta (5,3:1 sur blanc) |
| `accent` | `#c8481a` | boutons, panier, « + » actif, soulignement d'onglet (4,8:1 avec le blanc, AA) |
| `star` | `#e9a21a` | étoile de note uniquement |

### 3.2 Typographie

Une seule famille : **Manrope** (500, 600, 700, 800). Titres d'écran 28/34 en 800, titres de section 20/26 en 800, noms de restaurant 17/22 en 800, texte 15/21, méta 13/18. Chiffres tabulaires pour les prix, les délais et les notes. La taille de texte du système est respectée, plafonnée à 1,4×.

### 3.3 Formes

- Rayons : 14 (photos de plat, recherche, champs), 16 (photos de restaurant), 22 (feuille de la fiche), pilule (boutons, puces, panier).
- Ombres : légères, réservées aux pastilles et boutons ronds posés sur les photos, et au panier flottant.
- Icônes : Lucide, trait de 2.

### 3.4 États

Squelettes à la forme du contenu (après 300 ms), état vide avec l'action qui corrige, erreur qui distingue « hors ligne » et « serveur », bandeau discret si l'on affiche du cache, pull-to-refresh.

## 4. Spécificités du marché marocain

Inchangées : voir plus bas. Connexion principale par **numéro de téléphone + code SMS** (Twilio Verify), e-mail en option.

---

## 5. Écrans (direction Net)

**Accueil**
1. « Livrer à · Tout le Maroc » et l'accès au profil (initiale ou icône).
2. Recherche grise arrondie, envoyée au serveur après 300 ms.
3. Bulles rondes : Tout, Fait maison, puis chaque cuisine avec la photo d'une de ses tables. **Cette barre de filtres reste collée en haut pendant le défilement.**
4. Une seule liste de tables (pas de carrousel « Populaires » en plus, jugé de trop) : grandes cartes photo 16:9, pastille « Fait maison » en haut à gauche, délai en bas à droite, nom + note à droite, origine en dessous. **Chaque carte ouvre la fiche.**

**Fiche restaurant** (`/restaurant/[id]`)
1. Photo pleine largeur sous la barre d'état (léger dégradé pour la lisibilité), bouton retour rond.
2. Feuille blanche par-dessus : nom, note, délai, origine, bandeau « Fermé » si besoin, choix Livraison / À emporter.
3. Onglets de catégories ; au défilement, une barre compacte (retour, nom, onglets) apparaît. Les onglets mènent à leur section et suivent le défilement.
4. Plats : nom, description sur deux lignes, prix ; photo à droite avec un « + » rond qui devient la quantité une fois ajouté.
5. Panier flottant : nombre d'articles, « Voir le panier », sous-total.

**Panier** (`/panier`) : quantités, livraison ou à emporter, sous-total. La validation de commande est l'étape suivante, et le bouton le dit.

---

## 6. Marché marocain (détail)

- **Prix en MAD**, sans centimes inutiles, chiffres tabulaires. Format : `45 MAD`, jamais `MAD 45,00`.
- **Paiement à la livraison** : la norme au Maroc. Glovo Maroc ne réalise que 57 % de ses transactions par carte, et son directeur général cite les pages de validation bancaire mal adaptées au mobile comme un frein. Au checkout (étape suivante), « Espèces à la livraison » est présenté au même niveau que la carte, sans le cacher.
  Sources : https://medias24.com/2025/11/27/le-constat-terrain-de-hamza-bennani-naciri-glovo-sur-un-e-commerce-encore-peu-fluide-1585673/ ,
  https://fr.le360.ma/economie/e-commerce-marocain-pourquoi-le-paiement-a-la-livraison-resiste_GI6D4MDOZVBLZNGSR7A5Q67B3M/ ,
  https://www.challenge.ma/e-commerce-pourquoi-le-marocain-est-il-accro-au-paiement-a-la-livraison-326026/
- **Langues** : FR par défaut, EN disponible. L'arabe (RTL) est prévu plus tard. Dès maintenant :
  - utiliser `start` / `end` plutôt que `left` / `right` dans les styles ;
  - ne jamais coder un chevron directionnel en dur ;
  - ne mettre aucun texte dans les images.
- **Adresse** : au Maroc, les adresses sont souvent approximatives (quartier, point de repère). Plus tard, la sélection d'adresse proposera un champ « Indications pour le livreur ». À cette étape, l'en-tête affiche la ville.
- **Réseau** : le réseau mobile peut être instable. Le cache React Query reste affiché hors ligne et les images sont mises en cache sur disque.

---
