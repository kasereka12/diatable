# DiaTable mobile — direction design

> Statut : proposition, à valider avant tout code d'interface.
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

## 3. La direction propre à DiaTable

DiaTable n'est pas une app de livraison généraliste. C'est **la table de la diaspora au Maroc** : des cuisines sénégalaise, libanaise, ivoirienne, syrienne… préparées par des restaurants et des cuisiniers à domicile. L'identité du site existe déjà : papier crème chaud, terracotta, bois, Playfair Display, photos de plats. Le mobile la prolonge et la resserre.

### Les 5 choix qui font la personnalité

1. **La carte de menu.** Les noms de restaurants et les titres de section sont en Playfair Display, comme sur une carte de restaurant imprimée. Toutes les données (note, délai, prix) sont en DM Sans avec des chiffres tabulaires. Le contraste entre un titre éditorial et des données nettes est la signature typographique.

2. **L'étiquette d'origine.** Chaque table porte une petite ligne en capitales espacées au-dessus de son nom : `SÉNÉGALAISE · CASABLANCA`. C'est l'équivalent d'une étiquette d'épicerie. Elle remplace le drapeau emoji et dit en un regard ce qui distingue DiaTable : l'origine de la cuisine.

3. **Le plateau de bois, pas le fond de bois.** La texture bois du site n'apparaît qu'à un seul endroit par écran : le bandeau d'en-tête de l'accueil, comme le plateau d'une table sur lequel on pose l'adresse et la recherche. Elle sert aussi de visuel de repli pour les restaurants sans photo. Le reste de l'interface est sur papier crème.

4. **Pas de cartes flottantes.** Les photos sont arrondies et posées directement sur le papier. Les informations sont dessous, sans conteneur blanc ni ombre. Dans les listes, on sépare par un filet fin couleur sable, comme les lignes d'une carte. L'ombre est réservée à ce qui flotte réellement : barre panier, feuille modale.

5. **« Fait maison » est un statut, pas un filtre caché.** Les cuisiniers à domicile (`type = homecook`) ont un badge dédié (icône toque, contour terracotta) et un contrôle segmenté en haut de l'accueil : `Tout · Restaurants · Fait maison`. C'est la promesse de DiaTable et elle se voit dès le premier écran.

### 3.1 Couleurs

Le `tailwind.config.js` du web contient une palette or et violet nuit (`gold #f4a828`, `dark #12111a`…). Mais l'identité **réellement visible** sur le site est codée en dur dans `index.css` et les composants : terracotta `#c5611a` (275 occurrences), crème chaud `#eae5d9` (fond du `body`), encre `#1f1f1f`, brun `#504640`, taupe `#80716a`, sable `#bd9f87`.

Le mobile part de cette identité visible. Les deux palettes sont stockées dans les tokens de `@diatable/core` (voir le plan technique).

| Rôle mobile | Valeur | Origine | Usage |
|---|---|---|---|
| `paper` | `#eae5d9` | fond du site | fond des écrans |
| `paperRaised` | `#f9f4ee` | `cream` Tailwind | champs, barre d'onglets, feuilles |
| `paperSunken` | `#f2ebe0` | `cream2` Tailwind | skeletons, zones en creux |
| `ink` | `#1f1f1f` | texte du site | texte principal (13,1:1 sur `paper`) |
| `inkSoft` | `#504640` | site | texte secondaire (7,3:1) |
| `inkMuted` | `#6b5d55` | **nouveau**, dérivé de `#80716a` | méta, légendes (5,0:1). `#80716a` n'atteint que 3,7:1 : insuffisant pour du petit texte |
| `rule` | `#bd9f87` | sable du site | filets, bordures, jamais du texte |
| `terracotta` | `#c5611a` | primaire du site | accents : icône active, indicateur d'onglet, filets forts, pull-to-refresh |
| `terracottaDeep` | `#a04d12` | site | **boutons pleins et texte terracotta** (4,7:1 sur `paper`, 5,5:1 en texte clair dessus) |
| `gold` | `#f4a828` | Tailwind | étoile de note uniquement, jamais du texte |
| `night` | `#12111a` | `dark` Tailwind | voile sur les photos, bandeau bois assombri |
| `success` | `#16a34a` | site | « Ouvert », confirmations |
| `danger` | `#dc2626` | site | erreurs |

Décision à valider : sur le web, les boutons pleins sont en `#c5611a` avec du texte blanc (4,1:1, sous le seuil AA pour du texte de 16 px). Le mobile utilise `#a04d12` pour les boutons pleins et garde `#c5611a` pour les accents non textuels.

Pas de mode sombre à cette étape. Les tokens sont nommés par rôle pour l'ajouter plus tard sans renommer.

### 3.2 Typographie

Polices : **Playfair Display** (600, 700, 600 italique) et **DM Sans** (400, 500, 600), les mêmes que le site, chargées avec `expo-font` depuis `@expo-google-fonts`. Pour l'arabe, plus tard : une police arabe dédiée (piste : IBM Plex Sans Arabic), jamais Playfair en italique.

Échelle (taille / interligne, en points) :

| Token | Police | Taille / interligne | Usage |
|---|---|---|---|
| `display` | Playfair 700 | 30 / 36 | titre d'écran principal (une fois par écran au plus) |
| `title` | Playfair 600 | 23 / 28 | titres de section (« À la une ») |
| `name` | Playfair 600 | 19 / 24 | nom de restaurant dans une carte |
| `nameSmall` | Playfair 600 | 16 / 21 | nom dans un carrousel étroit |
| `bodyLg` | DM Sans 500 | 17 / 24 | libellés de bouton, champ de recherche |
| `body` | DM Sans 400 | 15 / 22 | texte courant |
| `bodyStrong` | DM Sans 600 | 15 / 22 | prix, valeurs |
| `meta` | DM Sans 500 | 13 / 18 | note, délai, distance |
| `caption` | DM Sans 500 | 12 / 16 | badges, aides |
| `overline` | DM Sans 600 | 11 / 14, espacement +1,2, capitales | étiquette d'origine, sur-titres |

Règles :
- Chiffres tabulaires (`fontVariant: ['tabular-nums']`) pour les prix, les délais et les notes.
- Prix : `45 MAD`, le montant en `bodyStrong`, `MAD` en `caption` collé à une espace insécable. Pas de décimales si elles valent zéro.
- La taille de texte du système est respectée, plafonnée à 1,4× (`maxFontSizeMultiplier`).
- Playfair n'est jamais utilisé en dessous de 16 pt ni pour des données.

### 3.3 Espacements

Grille de 4 pt : `0, 4, 8, 12, 16, 20, 24, 32, 40, 56`.

- Marge latérale des écrans : **20**.
- Espace entre une photo et son texte : **10**. C'est la seule exception à la grille, pour coller le texte à son image.
- Espace entre deux cartes de liste : **24**, avec un filet `rule` à 0,5 de opacité au milieu.
- Espace entre sections : **32**.
- Cibles tactiles : **44 × 44** minimum ; **56** de haut pour les actions principales et partout dans l'interface livreur.

### 3.4 Rayons

| Token | Valeur | Usage |
|---|---|---|
| `xs` | 4 | étiquettes, badges |
| `sm` | 8 | vignettes de plat, petits conteneurs |
| `md` | 14 | photos de restaurant |
| `lg` | 22 | feuilles modales (coins du haut), barre panier |
| `pill` | 999 | recherche, puces de catégorie, boutons |

Le web ne définit pas de rayons dans Tailwind (il utilise les valeurs par défaut). Ces rayons sont donc propres au mobile.

### 3.5 Ombres

Une seule ombre, `float` : couleur `night`, opacité 0,18, rayon 16, décalage vertical 6 (Android : `elevation` 6). Elle est réservée à la barre panier, aux feuilles modales et au bouton d'action flottant de l'interface livreur. **Aucune ombre sur les cartes.**

### 3.6 Photos

- Carte de liste : pleine largeur, ratio **16:9**, rayon `md`.
- Carrousel « À la une » : 280 pt de large, ratio **4:3**.
- Plat (étape suivante) : vignette carrée de 96 pt, rayon `sm`, à droite du texte.
- Chargement via `expo-image` : cache disque, fondu de 180 ms, fond `paperSunken` pendant le chargement.
- Voile en bas de photo (dégradé `night` de 0 à 45 %) **seulement** quand un texte est posé dessus.
- Restaurant fermé : photo désaturée à 60 % et étiquette « Fermé · ouvre à 18:00 » quand l'horaire est connu.
- **Sans photo** : texture bois assombrie, avec l'initiale du restaurant en Playfair 700 crème au centre. Pas de dégradé de couleur, pas d'icône générique.

### 3.7 Icônes

Une seule bibliothèque : **Lucide** (`lucide-react-native`), la même famille que le site (`lucide-react`). Trait de 1,75, tailles de 16, 20 et 24. Les icônes accompagnent un texte ; une icône seule n'est utilisée que si son sens est universel (retour, fermer, rechercher) et elle a toujours un `accessibilityLabel`.

### 3.8 Mouvement

- Durées : `fast` 120 ms (appui), `base` 200 ms (apparition), `slow` 280 ms (feuilles, barre panier).
- Courbe : ease-out pour les entrées, ease-in pour les sorties. Pas de rebond.
- Appui sur une carte : échelle 0,98 et opacité 0,9, avec l'`Animated` de React Native (pas de bibliothèque d'animation à cette étape).
- Skeleton : pulsation d'opacité 0,5 ↔ 1 sur `paperSunken`, 1,1 s, sans balayage brillant (plus calme, plus « papier »).
- Si l'utilisateur a activé la réduction des animations, la pulsation et l'échelle sont désactivées.

### 3.9 États

- **Chargement** : skeleton à la forme exacte de l'écran (bandeau, puces, carrousel, deux cartes), affiché seulement après 300 ms.
- **Vide** (aucun résultat) : titre en Playfair italique (« Aucune table ne correspond. »), une phrase qui explique pourquoi (filtres actifs), et un bouton qui **corrige** la situation (« Effacer les filtres »). Pas d'illustration.
- **Erreur** : on distingue « hors ligne » (via `onlineManager`) et « le serveur n'a pas répondu ». Une phrase claire, un bouton « Réessayer ». Si des données en cache existent, on les garde à l'écran avec un bandeau discret au lieu de tout remplacer.
- **Pull-to-refresh** : indicateur couleur `terracotta`.

---

## 4. Spécificités du marché marocain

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

## 5. Application à l'écran Accueil (étape 2)

De haut en bas :

1. **Bandeau bois** (texture assombrie par `night` à 55 %), sous la barre d'état :
   - ligne « Livrer à » + ville + chevron (non interactif à cette étape, il le sera avec l'adresse) ;
   - titre `display` en Playfair : « Qu'est-ce qu'on mange ce soir ? ». La formule change selon l'heure : midi, soir, nuit ;
   - champ de recherche en pilule `paperRaised`, icône loupe. La recherche est envoyée à `fetchRestaurantListings` (`search`) après 300 ms de pause.
2. **Contrôle segmenté** `Tout · Restaurants · Fait maison` (filtre `type`).
3. **Puces de cuisine** défilant horizontalement. Libellés textuels, puce active en `ink` pleine, les autres avec un contour `rule`.
4. **« À la une »** : carrousel horizontal des tables mises en avant (`is_home_featured`, sinon offre premium). Il est masqué quand une recherche ou un filtre est actif.
5. **« Toutes les tables »** : liste verticale paginée au défilement (24 par page), cartes pleine largeur :
   - photo 16:9 ;
   - étiquette d'origine `SÉNÉGALAISE · CASABLANCA` ;
   - nom en Playfair ;
   - une ligne de méta : étoile or + `4,6 (128)` · `25–35 min` · badge `Fait maison` ou `Vérifié`. Sans avis : « Nouveau » au lieu de la note ;
   - mise en avant payante signalée par un discret « Mis en avant » en `overline`, par honnêteté envers le client.
6. **Pull-to-refresh**, skeleton, états vide et erreur comme décrit en section 3.9.

Barre d'onglets : fond `paperRaised`, filet `rule` en haut, icône et libellé actifs en `terracottaDeep`, inactifs en `inkMuted`. Pas de bleu système.
