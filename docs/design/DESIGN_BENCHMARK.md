# Benchmark de design — DiaTable mobile (Phase 2)

Date : 2026-12-16. Suite de [UX_UI_AUDIT.md](UX_UI_AUDIT.md).

## 0. Méthode et limites

- **Outil réellement utilisé** : le MCP Mobbin (`search_screens`), 13 recherches ciblées, une par écran clé de DiaTable. Chaque écran cité a été regardé en image, pas seulement par son titre.
- **Limite importante : Mobbin n'a pas d'Android.** Toutes les références sont **iOS**. DiaTable vise **iOS et Android à parts égales**. Pour iOS, les références s'appliquent telles quelles. Pour Android, on garde les principes (hiérarchie, densité, ordre des informations) et on rend les conventions de chaque système là où elles diffèrent : retour système et bouton retour Android, feuilles et dialogues Material, barre d'onglets, zones sûres (encoche iOS, boutons de navigation Android). Règle : **une seule mise en page, des comportements natifs par plateforme**, pas deux designs.
- **Pas d'app restaurant ni d'app livreur dans Mobbin.** La recherche « commandes entrantes côté commerçant » a renvoyé Shopify, Weverse, Amazon et Universe, pas de tablette restaurant ni d'app coursier (Uber Eats Orders, Glovo Partners, DoorDash Dasher sont absents). Pour ces espaces, les références sont indirectes et marquées comme telles.
- **Ce qu'on ne copie pas** : logos, couleurs de marque, illustrations, textes. On retient des mécanismes.
- Liens : chaque référence pointe vers l'écran exact sur Mobbin.

### Apps étudiées (24 apps de livraison ou de restauration, 6 hors secteur)

Livraison : DoorDash, Uber Eats, Postmates, Grubhub, Wolt, Glovo, Deliveroo, talabat, foodpanda, Grab, Gojek, Zomato, Swiggy, Snoonu, Keeta, Skip.
Restaurants avec commande : Grill'd, Panera Bread, Subway, sweetgreen, CHOPT, Crumbl, Wonder, TheFork, OpenTable.
Hors secteur (un seul motif retenu chacun) : Woolworths (étapes de suivi), Shopify (liste de commandes), Glow et Opera (erreur réseau), Google Maps (fiche lieu).

Les plus proches de DiaTable par le contexte (Maroc, Moyen-Orient, Afrique, paiement en espèces, livreurs moto) : **talabat, Glovo, Snoonu, Keeta, foodpanda**. Ce sont elles qu'on regarde en premier quand deux références se contredisent.

---

## 1. Accueil (liste des restaurants)

Lié à : P1-3, P1-G (premier restaurant aux deux tiers de l'écran, 1,3 restaurant visible), P2 « Casablanca, Casablanca ».

| Référence | Ce qui marche | Pourquoi |
|---|---|---|
| [Postmates](https://mobbin.com/screens/89012620-c6c6-409f-a6e1-300c6997ca49?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Une recherche, puis directement une liste de grandes photos. Une seule ligne de méta : note, avis, délai. | Le premier restaurant est visible sans défiler. La photo vend, le texte confirme. |
| [Grubhub](https://mobbin.com/screens/d137d8b2-1be3-4982-aeba-97163afc944d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Adresse et bascule Livraison / À emporter dans l'en-tête, puces de tri en dessous. | Le mode de livraison est décidé avant de choisir, pas au checkout. |
| [Grab](https://mobbin.com/screens/b6ca5588-deb5-4c0d-8463-38ac2b27785a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Lignes compactes : vignette carrée à gauche, texte à droite. | 4 à 5 restaurants par écran. Utile quand le catalogue est petit et qu'on veut tout voir. |
| [foodpanda](https://mobbin.com/screens/bd24cb90-34b8-4956-a83d-b2b8a09d058c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Halal » traité comme une catégorie de filtre, pas comme un badge. | Ce qui est vrai pour tous n'a pas besoin d'être répété sur chaque carte. |
| [Zomato](https://mobbin.com/screens/7873caa4-57cf-4a72-b782-d73e4e0c740b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | La carte d'un restaurant montre un carrousel de ses plats. | On choisit souvent un plat, pas un restaurant. |
| [Gojek](https://mobbin.com/screens/6e394723-1add-466a-a592-ea6a5bd3416b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Raccourcis par catégorie en grille, puis liste. | Entrée rapide, mais prend de la hauteur. |

**À adapter pour DiaTable**
- Viser **le premier restaurant au-dessus de la ligne de flottaison** sur un téléphone de 6,4″ : en-tête (adresse + recherche), une rangée d'origines, puis la liste. « Aujourd'hui seulement » et « Goût de chez nous » passent **sous** les premiers restaurants, ou deviennent une seule rangée horizontale.
- Carte restaurant : une photo à ratio 16:9 (au lieu de ~960 px de haut), nom, **une** ligne de méta (cuisine d'origine · délai · frais). Objectif : 2,5 cartes visibles.
- L'**origine** (Sénégal, Côte d'Ivoire, Cameroun…) est l'axe de DiaTable : c'est notre « catégorie » à la foodpanda. Les bulles d'origine restent, mais la barre collante (bulles + puces = 22 % de l'écran) se réduit à **une** rangée quand on défile.
- Le carrousel de plats de Zomato est intéressant pour « Goût de chez nous » (montrer le plat signature, pas le restaurant).

**Inadapté** : bannières promotionnelles plein écran (Gojek, Grab). DiaTable a peu de restaurants ; une bannière pousserait encore la liste vers le bas.

---

## 2. Fiche restaurant (menu)

Lié à : P1-C (ordre du menu, corrigé), P2 « toucher un plat ne fait rien », badges trop nombreux, icône « ? » incomprise, chevauchements en bas d'écran.

| Référence | Ce qui marche | Pourquoi |
|---|---|---|
| [DoorDash](https://mobbin.com/screens/0ea12219-de51-4157-b883-6dd7c0887c5f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Onglets de catégories collants avec une icône liste et une loupe à gauche. Ligne de plat : nom, description sur 2 lignes, prix, photo à droite avec « + » posé dessus. Barre panier rouge en bas : nom du restaurant + total. | Toute la ligne est cliquable ; le « + » est un raccourci, pas la seule cible. |
| [Grubhub](https://mobbin.com/screens/3f316527-68ee-40b6-b587-c9fd0cd1e0c6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Section « Populaires » en cartes horizontales avant le menu complet. | Le client indécis a une réponse immédiate. |
| [Grill'd](https://mobbin.com/screens/e0b166c7-a999-4a15-b831-4dccb38f32e5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Étiquette « POPULAR » en petites capitales au-dessus du nom, régimes en petits codes discrets (DF, GFR). Barre « 13,90 $ · VIEW ORDER ». | Les régimes sont présents mais ne crient pas. |
| [Skip](https://mobbin.com/screens/6fdf5ec8-7734-4e32-b87e-95a0c2ca82b1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Recherche dans le menu en tête, onglets soulignés, barre panier « 1 · View Order · 12,68 $ » couleur de la marque. | Le compteur, l'action et le total tiennent sur une ligne. |
| [TheFork](https://mobbin.com/screens/5a6057a9-5f85-4f94-a995-6be47e70fbcc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Onglets avec le nombre de plats : « Salades (8) », « Entrée (11) ». | On sait d'avance si la section vaut le défilement. |
| [Wolt](https://mobbin.com/screens/c4c3a41b-d133-473e-9e3b-28113ca0c3c6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Swiggy](https://mobbin.com/screens/ed40ea47-2301-47ff-a53c-e9bb04bc83c9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | En-tête photo, infos du restaurant compactes, menu juste après. | La photo pose l'ambiance sans repousser le menu. |

**À adapter pour DiaTable**
- La fiche a déjà des puces de catégories avec défilement (`restaurant/[id].tsx`). Il manque : la **ligne entière cliquable** qui ouvre la fiche du plat, et une section **« Les plus commandés »** en tête si les données existent (sinon rien, pas de fausses données).
- **Méta du plat** : une seule ligne. On retire « Halal » de chaque plat (le filtre suffit, comme foodpanda), on garde « Épicé » et « Végétarien » en petites étiquettes discrètes à la Grill'd, et les allergènes passent dans la fiche du plat.
- L'icône « ? » (histoire du plat) devient un lien texte « L'histoire de ce plat » dans la fiche du plat.
- **Barre panier** : couleur d'accent (orange), « N · Voir le panier · total », à la Skip. Un seul élément en bas d'écran : le toast « ajouté / Annuler » s'affiche **au-dessus** de la barre, jamais par-dessus le « + » d'un plat.

**Inadapté** : les fonds très colorés de Panera ([Panera Bread](https://mobbin.com/screens/803db924-4fb6-420f-8842-a240d7f39c38?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) qui viennent d'une marque unique. DiaTable montre beaucoup de restaurants différents : le fond doit rester neutre pour que les photos des plats ressortent.

---

## 3. Fiche plat et options

Lié à : P2 « toucher un plat ne fait rien ». Composant existant : `features/restaurants/DishOptionsSheet.tsx`.

| Référence | Ce qui marche | Pourquoi |
|---|---|---|
| [Keeta](https://mobbin.com/screens/364d5d75-3d96-4b89-a2fd-f791f41dea35?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Grande photo, nom, prix, description, puis groupe d'options avec « Required » et « Select 1 ». En bas : quantité − 1 + et « Add to cart · prix ». | Le bouton affiche le prix final : pas de surprise. |
| [Grab](https://mobbin.com/screens/62e39790-c297-466e-b0cc-7338f0ffd080?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Optional, max 1 » à côté du titre du groupe. « Préférence si indisponible ». « Note au restaurant ». Bouton « Add to Basket · 149.500 (Incl. tax) ». | Chaque règle est écrite à côté du choix, pas dans une erreur après coup. |
| [foodpanda](https://mobbin.com/screens/d0f134a4-fe95-498c-8a1f-1fe948a5ff50?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Instructions spéciales » avec compteur 19/500, « Si ce produit n'est pas disponible : Le retirer de ma commande ». | Évite l'appel du restaurant au client quand un plat manque. |
| [Snoonu](https://mobbin.com/screens/2d885149-c459-4c79-83f7-aa0209230401?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Le restaurant et son délai rappelés dans la fiche du plat. | Contexte quand on arrive sur le plat depuis l'accueil. |
| [Skip](https://mobbin.com/screens/c4c06001-d3de-4c9b-ac0e-7502be01b334?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Onglets en haut de la feuille quand il y a beaucoup de groupes. | Utile seulement pour les menus très longs. |

**À adapter pour DiaTable**
- Toucher un plat ouvre la fiche (photo, nom, prix, description, options s'il y en a, note au restaurant, quantité, « Ajouter · prix »). Le « + » de la liste reste un ajout direct pour les plats sans options obligatoires.
- Écrire « Obligatoire · 1 choix » / « Facultatif · jusqu'à 3 » à côté de chaque groupe.
- « Si ce plat manque » : **changement de logique métier** (nouveau champ en base), donc **à valider** avant tout travail.

**Inadapté** : « Fréquemment achetés ensemble » avec prix barrés (foodpanda). Il faut des données de ventes et une politique de remise que DiaTable n'a pas.

---

## 4. Panier et frais

Lié à : **P0-1** (34 → 49 MAD entre panier et checkout, corrigé dans le commit a7ccdb4). Le benchmark confirme la correction.

| Référence | Ce qui marche | Pourquoi |
|---|---|---|
| [DoorDash](https://mobbin.com/screens/18e4ba52-30bb-4fbe-ac20-1ccd90833ac8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Sous-total, Frais de livraison ⓘ, Frais de service ⓘ, Taxes estimées, Total, **avant** le paiement. | Le client voit tout ce qu'il paiera dès le panier. |
| [Wolt](https://mobbin.com/screens/2fe5554c-2bb5-4ada-94c1-cc4816bc7291?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Livraison (1,6 km) » et lien « Comment fonctionnent les frais ». | Les frais sont justifiés, donc acceptés. |
| [Glovo](https://mobbin.com/screens/8a39aa60-7bd0-43e8-ab84-7252588750a3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Total estimé », « Coût de service estimé ». | Le mot « estimé » est honnête quand l'adresse n'est pas encore connue. |
| [CHOPT](https://mobbin.com/screens/5bef32fc-206b-4681-bd4f-ea32a68feede?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Bouton « PLACE ORDER · 8,39 $ ». | Le montant est dans l'action. |
| [Postmates](https://mobbin.com/screens/8f15acd1-4efc-494a-b38a-4f9dea6378c3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Snoonu](https://mobbin.com/screens/824229c1-14b2-4f94-8035-c76faf007c0d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Récapitulatif court, articles modifiables sur place. | Moins d'allers-retours vers le menu. |

**À adapter pour DiaTable**
- Déjà fait : ligne Livraison en fourchette (ou plafond 15 DH), ligne Frais de service, « Total estimé » et la mention « montant exact avec l'adresse ».
- Reste : une petite icône ⓘ sur « Frais de service » qui ouvre une phrase d'explication (« Il fait vivre l'app et plafonne la livraison à 15 DH »). C'est le mécanisme Wolt, et c'est l'argument de DiaTable.
- Le bouton du checkout porte le total : « Commander · 49 MAD ».
- Le restaurant est représenté par sa photo, pas une initiale.

**Inadapté** : la ligne « Taxes estimées » (non pertinente au Maroc pour ce modèle) et le pourboire avant commande (pas dans la logique DiaTable, et c'est une décision métier).

---

## 5. Checkout (adresse, paiement)

Lié à : P2 « cartes dans des cartes », champ téléphone vide, carte bancaire « bientôt » trop visible.

Les recherches panier ont aussi montré des checkouts (DoorDash, Glovo, Postmates). Le motif commun : **des lignes séparées par des filets, pas des cadres**. Chaque ligne = icône discrète, libellé, valeur, chevron (« Adresse · Rue X · > », « Paiement · Espèces · > »). Les sections ne sont pas des cartes ; seule la feuille entière l'est.

**À adapter** : remplacer les cadres imbriqués du checkout par des lignes, garder l'orange pour le seul bouton final, réduire « Carte bancaire bientôt disponible » à une ligne grisée, préremplir le téléphone après la première commande.

---

## 6. Suivi de commande

Lié à : écran `commande/[id].tsx` (carte en haut, feuille avec délai, code de remise, livreur).

| Référence | Ce qui marche | Pourquoi |
|---|---|---|
| [Postmates](https://mobbin.com/screens/f9564717-cda2-43df-80c3-2d75bc1c832a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Heading your way… · Arrives 3:30 PM », barre de 4 segments, **bloc « Share delivery PIN » avec 4 chiffres en grand** dans des cases, puis le coursier, Appeler / Message. | Le code de remise est l'élément le plus visible après l'heure. |
| [Uber Eats](https://mobbin.com/screens/3eedd74f-9224-4cad-bfec-040121ebb5dc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Même bloc PIN, feuille sur la carte. | Confirme le motif. |
| [DoorDash](https://mobbin.com/screens/0ac21626-ab7a-4ce9-8ab7-808d064cdb45?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Updated time 10:10 – 10:16 » (fourchette de 6 min), barre d'étapes avec **icônes** (restaurant, voiture, maison), boutons appel et message ronds. | Fourchette courte = crédible. |
| [talabat](https://mobbin.com/screens/4418e499-c89b-49ff-8205-9d37c0c6af8a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Pastille « À l'heure ». | Rassure sans détail. |
| [Wonder](https://mobbin.com/screens/9b6abe84-81c2-468f-ba02-dfa25489f557?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Grand titre d'état « On the way », heure d'arrivée, 4 étapes nommées sous les points. | Lisible d'un coup d'œil, même à 200 %. |
| [Subway](https://mobbin.com/screens/71e2a3ff-a49c-41cc-b83a-af66095b3ba8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Contacter le livreur » et « Appeler le restaurant » côte à côte. | Deux interlocuteurs, deux boutons clairs. |
| [Woolworths](https://mobbin.com/screens/8c877296-bfcd-48a8-bd91-61485c1e2b1b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (hors secteur) | Liste verticale d'étapes avec une phrase par étape. | Version sans carte, utile pour le retrait sur place. |
| [foodpanda](https://mobbin.com/screens/e9535db6-10e1-4c82-899a-f034c749d0cb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Grab](https://mobbin.com/screens/e488eb81-4d0f-44a1-acc7-0c08c82af941?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Feuille sur carte, ETA en grand. | Même modèle. |

**À adapter pour DiaTable**
- L'écran a déjà la bonne structure. À renforcer : le **code de remise** en 4 grands chiffres dans des cases (lisible par le livreur à 1 m), avec « Donnez ce code au livreur à la remise ».
- L'heure d'arrivée en titre (« Arrive vers 20 h 15 ») plutôt qu'une durée, avec une fourchette courte.
- Barre d'étapes à 4 segments avec libellés (Reçue · En préparation · En route · Livrée). Pour le retrait, la version liste à la Woolworths.

**Inadapté** : pourboire dans le suivi (Postmates « TIP »), badges « Top Dasher » et notes du livreur. Décisions métier non prises.

---

## 7. Espace restaurant (commandes entrantes) — références indirectes

Lié à : P1-2 (accepter sans retour, corrigé dans 3295ed7), P1-1 (erreur affichée comme vide, corrigé).

Mobbin n'a pas d'app de tablette restaurant. La référence la plus utile est [Shopify](https://mobbin.com/screens/67520e8c-0f26-44a6-ac5a-b2690d3aa1c1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) : puces de filtre « Tous · Non traitées · Impayées », ligne de commande = numéro, client · nb articles · heure, montant à droite, étiquettes d'état en gris. [Skip](https://mobbin.com/screens/189b4ee0-d2b6-4c62-8969-e5fc7eb806fd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) montre une commande active avec un seul gros bouton d'action.

**À adapter** : sur l'écran restaurant, un compteur et des puces d'état en haut (Nouvelles · En préparation · Prêtes), la commande nouvelle en tête avec **un** bouton principal (Accepter) et Refuser en secondaire. Le son et la vibration à l'arrivée d'une commande comptent plus que le visuel : à vérifier sur appareil avec un compte restaurant.

**Inadapté** : Weverse, Amazon, Universe ([Weverse](https://mobbin.com/screens/d4c8e746-eb90-4b1b-8662-5f5c5d160f75?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Amazon](https://mobbin.com/screens/99f782f9-8593-403a-ab94-bcf6e7b5b12d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Universe](https://mobbin.com/screens/9b301955-3cf5-4843-90f9-d68356b30896?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) : pages de détail e-commerce, rien sur la cadence d'une cuisine.

---

## 8. Espace livreur — références indirectes

Pas d'app coursier sur Mobbin. On transpose les écrans de suivi client (section 6) vers le livreur :
- Une course = **une étape à la fois** en titre (« Récupérer chez Mama Africa » puis « Livrer à Rue X »), avec un seul bouton plein largeur pour passer à l'étape suivante (le modèle de la barre d'étapes DoorDash, vue côté livreur).
- Appeler / Itinéraire en boutons ronds, comme Subway et DoorDash.
- La saisie du code client en 4 cases, symétrique du bloc PIN de Postmates.

À valider sur appareil avec un compte livreur ; l'audit ne l'a pas encore couvert.

---

## 9. Profil / compte

| Référence | Ce qui marche |
|---|---|
| [sweetgreen](https://mobbin.com/screens/e02cf925-5e80-4aa1-ae32-5bf72b0598a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Le prénom en grand, puis une liste de lignes icône + libellé, séparées par des filets. Aucune carte. |
| [talabat](https://mobbin.com/screens/33381e33-9c2d-426e-a761-07a5ce15b03d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Avatar à initiale, pays sous le nom, réglages en haut à droite, une seule bannière, puis la liste. « Devenir partenaire » en bas de liste. |
| [Deliveroo](https://mobbin.com/screens/0dd3a023-0a24-424b-96e3-74404da7016e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Groupes de lignes : commandes/favoris, puis compte, puis aide. « Commandes · 1 en cours » avec point rouge. |
| [Zomato](https://mobbin.com/screens/492acf64-29ea-4a52-abd0-60ec530982c5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Profil complété à 32 % » sur la ligne. |
| [Panera Bread](https://mobbin.com/screens/2b7eafef-5b23-4029-879e-8c2c792f75e4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Invitation « Quelle est votre adresse ? » fermable. |

**À adapter** : la structure de sweetgreen et talabat (nom + origine, puis lignes groupées), « Devenir livreur » / « Ouvrir ma table » en bas comme « Register as a partner » de talabat, et l'état de la commande en cours sur la ligne Commandes comme Deliveroo. Pas de carte par ligne.

**Inadapté** : programmes de fidélité, porte-monnaie et abonnements client (Zomato Gold, talabat pro) : n'existent pas chez DiaTable.

---

## 10. États vides, erreurs, hors ligne

Lié à : **P0-2** (blocage au lancement, corrigé par 05772e8), P1-1 (corrigé par `LoadError`), P1-E (bandeau hors ligne qui recouvre l'en-tête, **non corrigé**).

| Référence | Ce qui marche |
|---|---|
| [Zomato](https://mobbin.com/screens/75f456ee-9a20-476e-9ff6-ba091ff27adb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Une illustration de la marque, deux lignes (« Impossible de se connecter à internet. Vérifiez votre réseau. »), un lien « Réessayer » dans la couleur d'accent. |
| [Glow](https://mobbin.com/screens/40002101-c026-4d71-9f55-82cef3db9415?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | L'erreur reste **dans la zone de contenu** ; l'en-tête de l'écran reste en place. Bouton « Retry » discret. |
| [Opera](https://mobbin.com/screens/af7f57a4-9493-4f22-bb2a-48bc94a93f3e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | « Réessayer » à la fois en haut et en bas. |
| [Uber Eats](https://mobbin.com/screens/e0f35c2d-a1be-4dd9-9aaf-61e727c876e9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Restaurant fermé : « Commander pour plus tard » + « Voir le restaurant », et des alternatives. |

**À adapter**
- Le composant `LoadError` suit déjà le modèle Glow. Pour P1-E : le bandeau hors ligne doit **pousser** le contenu sous l'en-tête, comme Glow garde son en-tête.
- Restaurant fermé : à la Uber Eats, proposer d'autres tables de la même origine plutôt qu'un cul-de-sac. « Commander pour plus tard » est une **fonction nouvelle**, à valider.

---

## 11. Synthèse : les dix leçons qui guideront la direction artistique

1. **Le premier restaurant doit être visible sans défiler** (Postmates, Grab). C'est la mesure n° 1 de l'accueil.
2. **Une ligne de méta, pas quatre** : ce qui est vrai pour tous (Halal) devient un filtre (foodpanda).
3. **Toute la ligne d'un plat est cliquable**, le « + » est un raccourci (DoorDash, Grubhub).
4. **Le montant est dans le bouton** : « Ajouter · 45 MAD », « Commander · 49 MAD » (Keeta, CHOPT).
5. **Les frais sont expliqués là où ils apparaissent** (Wolt ⓘ) ; « estimé » quand l'adresse manque (Glovo).
6. **Le code de remise en grand, en cases** (Postmates, Uber Eats) : c'est le moment de vérité de DiaTable.
7. **Des fourchettes courtes ou une heure** (DoorDash 10:10–10:16), jamais « 5–55 min ».
8. **Des lignes et des filets, pas des cartes dans des cartes** (sweetgreen, checkouts DoorDash/Glovo).
9. **Une seule couleur d'action** : la barre panier prend la couleur de la marque (Skip, DoorDash).
10. **Les erreurs restent dans le contenu, l'en-tête ne bouge pas** (Glow).

Ce que DiaTable a et que les autres n'ont pas : **l'origine comme porte d'entrée** et l'histoire des plats. La direction artistique (phase 3) doit faire de ces deux éléments la signature, au lieu de les traiter comme des modules parmi d'autres.

## 12. Changements qui touchent la logique métier (à valider, pas lancés)

- « Si ce plat manque » dans la fiche plat (nouveau champ).
- « Commander pour plus tard » quand un restaurant est fermé.
- Section « Les plus commandés » : seulement si les données de ventes existent et sont exposées.
- Ordre du menu choisi par le restaurant (déjà noté dans l'audit).
