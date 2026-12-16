# DiaTable mobile : audit UX/UI (phase 1)

> Date : 16 décembre 2026.
> Portée : l'app mobile Expo (`apps/mobile`), pour ses trois rôles : client, restaurant (vendeur ou cuisinière à domicile) et livreur.
> Statut : audit seulement. Aucun fichier de l'app n'a été modifié.

## 0. Méthode, outils et limites

### 0.1 Outils réellement utilisés

| Outil | Disponible | Utilisé | Remarque |
|---|---|---|---|
| Lecture et recherche dans le code (Read, Grep, scripts) | oui | oui | Base principale de cet audit |
| Mobbin MCP | oui | oui | Une recherche test (« food delivery restaurant menu ») a renvoyé de vrais écrans DoorDash, Wolt, Swiggy, OpenTable, Crumbl et Google Maps. Mobbin ne couvre que **iOS et web**, pas Android. |
| Figma MCP | oui | non | Servira en phase 3 pour les maquettes |
| Artifacts claude.ai | oui | non | Pourra présenter les directions artistiques |
| Skills `code-review`, `simplify`, `run` | oui | non | Utiles en phase 8 |
| ADB (`C:\platform-tools\adb.exe`) | oui | oui | Téléphone Samsung : installation de l'APK, navigation, 21 captures, tests hors ligne, mode sombre et texte agrandi |
| Impeccable, UI UX Pro Max, Frontend Design | **non** | — | Absents de l'environnement. Alternative : grille critique manuelle (section 4) |
| Mobile MCP / Agent Device | **non** | — | Alternative : `adb exec-out screencap` dès qu'un téléphone est branché |
| Google Stitch | **non** | — | Alternative : Figma MCP + artifacts |
| Expo Skills, React Native Skills | **non** | — | Alternative : documentation Expo lue en ligne au besoin |

### 0.2 Inspection sur appareil (faite en partie)

**Appareil** : Samsung Android, 1080×2340 à 420 dpi, avec l'APK preview du 16 décembre (build a23440b6). Navigation et captures faites avec `adb`. **Aucun iPhone testé** : l'app vise iOS et Android, donc chaque correction devra aussi être vérifiée sur iOS (build TestFlight ou simulateur).

**Compte** : un compte client (« Micheline »). **Les espaces restaurant et livreur n'ont pas été inspectés sur l'appareil** : il faudrait un compte de chaque rôle.

**Conditions** : la session a commencé **sans réseau**, Wi-Fi associé mais sans adresse IP, puis le réseau est revenu. L'état hors ligne a donc été observé pour de vrai.

**Réglages du téléphone touchés puis remis** : mode sombre (testé puis désactivé), taille du texte (passée à 2,0 puis remise à 1,1), écran allumé sur USB (désactivé à la fin).

Les captures réduites sont dans `docs/design/captures/`.

Chaque constat porte l'une de ces mentions :

- **[observé]** : vu sur l'appareil, avec la capture indiquée ;
- **[code]** : vérifié en lisant le code ;
- **[hypothèse]** : déduit du code, à confirmer.

### 0.3 Mesures automatiques sur le code

| Mesure | Valeur | Lecture |
|---|---:|---|
| Fichiers TS/TSX | 160, environ 16 300 lignes | |
| Routes (écrans) | 52 | Inventaire en section 2 |
| Couleurs en dur hors du thème | 68 | Doit tendre vers 0 |
| `fontSize` en dur hors de l'échelle typo | 20 | Doit tendre vers 0 |
| Espacements et rayons numériques en dur | 225 | Une partie est légitime (tailles d'images), le reste contourne `space` / `radii` |
| `<Pressable>` / `accessibilityRole` / `accessibilityLabel` | 133 / 175 / 100 | Bonne couverture d'ensemble |
| Écrans avec un spinner plein écran | 9 | Contre 2 avec un skeleton (Accueil, Restaurant) |
| `Alert.alert` (boîtes natives) | 30 | Utilisées aussi pour des invitations à se connecter |
| Tests automatisés propres au mobile | 0 | Les 86 tests couvrent `core` et le web |

---

## 1. Compréhension du produit

### 1.1 Produit et utilisateurs

DiaTable est une plateforme de livraison de cuisine de la **diaspora** à Casablanca. Elle relie trois publics :

- **le client** : souvent originaire d'Afrique de l'Ouest ou centrale, il cherche « le goût de chez lui » ;
- **la table** : un restaurant ou une cuisinière à domicile, sur un abonnement Découverte, Pro ou Premium ;
- **le livreur** : à moto, indépendant (avec une caution) ou rattaché à un restaurant.

La proposition de valeur n'est pas « livrer vite n'importe quoi ». C'est **retrouver un plat précis de son pays, cuisiné par quelqu'un de confiance**. Cela doit guider toute la refonte : l'origine, le cuisinier et le plat du jour comptent plus que le délai ou les promotions.

### 1.2 Architecture technique (constat)

- **Expo SDK 58, React Native 0.88, Expo Router** : un groupe d'onglets par rôle, `(client)`, `(vendor)` et `(driver)`. Le layout de chaque groupe redirige selon le rôle.
- **Données** : TanStack Query avec un **cache persisté** (AsyncStorage) et un client Supabase. Le paquet `@diatable/core` est partagé avec le web.
- **Fluidité déjà en place** : préchargement des onglets voisins (`usePrefetchQueries`), préchargement au toucher d'une carte (`prefetchRestaurant`), actions hors ligne rejouées (`offlineActions`), catalogue en temps réel, écran de lancement qui attend le cache restauré.
- **Thème** : `src/theme`, avec une palette claire et une sombre aux mêmes rôles, Manrope en 4 graisses, une échelle typo de 11 styles, des espacements de 4 pt, des rayons, deux ombres et des durées d'animation. La direction « Net » est documentée dans `docs/mobile-design-direction.md`.
- **Composants partagés** (`src/ui`) : Button, Text, TextField, PhoneField, OtpInput, ListRow, BottomSheet, Segmented, Skeleton, Toast, OfflineBanner, ScreenHeader, Reveal, et une barre d'onglets flottante.
- **Animations** : l'API `Animated` de React Native. Reanimated 4 est installé mais n'est utilisé que dans un fichier. La préférence système « réduire les animations » est respectée (`useReducedMotion`).

**Verdict** : la base est **nettement au-dessus de la moyenne** d'une app à ce stade. Le chantier n'est pas de reconstruire le design system mais de **le faire respecter partout** et de **trancher l'identité visuelle**.

---

## 2. Inventaire des écrans et parcours

### 2.1 Écrans par rôle

**Commun et authentification** (8)
`(auth)/connexion` (photo plein écran), `connexion-email`, `inscription`, `code` (OTP), `mot-de-passe-oublie`, `auth/callback`, `bienvenue` (prénom), `origine` (« Vous venez d'où ? »), plus `+not-found`.

**Client** (25)
- Onglets : `index` (Accueil), `commandes`, `messages`, `profil`.
- Commande : `restaurant/[id]`, `plat/[id]`, `panier` (modale), `commander` (checkout), `paiement/retour`, `commande-envoyee/[id]`, `commande/[id]` (suivi et carte).
- Avis : `avis/[id]`, `avis/ecrire`, `avis/livraison/[id]`.
- Compte : `conversation/[id]`, `notifications`, `favoris`, `adresses`, `compte`, `parametres`, `mot-de-passe`, `email`, `contact`, `faq`, `legal/[doc]`.

**Restaurant** (4 + feuilles)
Onglets : `vendeur` (commandes du jour), `carte` (menu), `ma-table` (profil), et `plat/[id]` en mode édition. Feuilles : attribution d'un livreur, options des plats. Il partage `remise/[id]` avec le livreur.

**Livreur** (9)
- Onglets : `courses`, `caisse`, `historique`, `livreur` (profil).
- Activation : candidature, documents, règles, attente, puis `activation/index`, `identite`, `caution`, `regles`, `ma-caution`, `devenir-livreur`.
- Remise : `remise/[id]` (code client).

**Feuilles et états transverses**
DishOptionsSheet, DishStorySheet, DishPhotoViewer, PromoSheet, SaveAddressSheet, WhenPicker, MapPicker, AssignDriverSheet, InAppBanner, Toast, OfflineBanner, LaunchScreen, LiveOrderBar, CartBar.

### 2.2 Parcours critiques

1. **Première commande client** : ouverture, origine, accueil, restaurant, plat (options), panier, connexion (OTP), checkout, paiement espèces ou carte, confirmation, suivi, avis.
2. **Commande récurrente** : accueil, « Commander à nouveau » (ReorderStrip ou profil), checkout.
3. **Restaurant en service** : nouvelle commande, accepter, préparer, prête, attribuer un livreur, clôture par le code client.
4. **Livreur** : candidature, activation, disponible, offre, accepter, retrait, remise avec le code, caisse.
5. **Messagerie** client ↔ table.

---

## 3. Points forts (à préserver)

- **[code]** Un seul composant `Text`, branché sur l'échelle typo. Contrastes calculés et notés dans `colors.ts` (texte secondaire à 8,9:1, texte discret à 5,3:1, accent à 4,8:1). Mode sombre complet, avec un accent ajusté.
- **[code]** Cibles tactiles définies (44 pt, 56 pt pour le livreur), `hitSlop` utilisé 50 fois.
- **[code]** Skeletons affichés seulement après 300 ms (`useDelayedFlag`) : pas de clignotement sur un réseau rapide.
- **[code]** Cache persisté et écran de lancement qui attend le cache : l'app rouvre sur du contenu, pas sur une page blanche.
- **[code]** Accueil en `FlatList`, barre de filtres collante, pagination infinie, erreur de « charger plus » distincte de l'erreur globale, bandeau « données anciennes ».
- **[code]** Fiche restaurant : en-tête compact au défilement, onglets de catégories qui suivent la section visible, barre d'état adaptée à la photo.
- **[code]** Checkout : bouton principal collant en bas, `KeyboardAvoidingView`, tous les montants recalculés côté serveur.
- **[code]** Des éléments d'identité propres à DiaTable : « passeport du goût » (un tampon par cuisine), « Aujourd'hui seulement » (plats de rendez-vous avec les portions restantes), « Ce soir, comme à Dakar ».

---

## 4. Problèmes identifiés

Gravité : **P0** critique, **P1** important, **P2** amélioration significative, **P3** finition.
Complexité : S (moins d'une demi-journée), M (1 à 2 jours), L (plus).

### P0 : critiques (observés sur l'appareil)

#### P0-1 · Le prix grimpe de 44 % entre le panier et la page Commander

- **Écrans** : `panier.tsx`, puis `commander.tsx`. [observé] Captures `07-panier-34mad.jpg` et `09-commander-49mad.jpg`.
- **Constat** : pour un plat à 26 MAD, le panier affiche « Livraison à partir de 8 MAD, Total estimé 34 MAD ». La page suivante affiche « Livraison 15 MAD, Frais de service 8 MAD, Total 49 MAD ». La fiche restaurant, elle, annonce « 15 MAD livraison max. ».
- **Cause probable** : le panier montre le minimum de livraison et ignore les frais de service. Le checkout applique la règle complète de `create-order` (`customerFees`).
- **Impact** : les frais révélés tard sont la première cause d'abandon de panier dans l'e-commerce. Sur un public qui compte, découvrir 15 MAD de plus au dernier écran casse la confiance, et peut-être la commande.
- **Recommandation** : un seul calcul partagé (`customerFees` de `core`) dans le panier, avec la ligne « Frais de service » et une livraison affichée en fourchette honnête (« 8 à 15 MAD selon l'adresse ») tant que l'adresse n'est pas connue. Même libellé sur la fiche restaurant.
- **Complexité** : S à M. **Risque** : faible, car l'affichage seul change et le serveur recalcule toujours.

#### P0-2 · L'app peut rester bloquée sur le logo au lancement

- **Écran** : `ui/LaunchScreen.tsx` et `app/_layout.tsx`. [observé] Capture `01-lancement-bloque.jpg`.
- **Constat** : au premier lancement après l'installation, avec un Wi-Fi sans accès Internet, l'app est restée **plus de 3 minutes** sur le logo orange. Après un arrêt forcé et une relance, toujours sans réseau, elle s'est ouverte normalement. Le problème est donc intermittent.
- **Cause probable** [code + hypothèse] : la Stack n'est montée que si `ready` (polices + session + langue) est vrai. Le délai maximal de 4 s (`LAUNCH_MAX_MS`) ne s'applique qu'à `contentReady`, pas à `ready`. Or `supabase.auth.getSession()` peut attendre le rafraîchissement d'un jeton expiré sur un réseau qui ne répond pas, et son `.then` n'a ni `.catch` ni délai maximal.
- **Impact** : une app qui ne s'ouvre pas est l'échec le plus grave possible. Au Maroc, les réseaux Wi-Fi « connectés sans Internet » et la 4G faible sont fréquents.
- **Recommandation** : un délai maximal sur la lecture de la session (afficher l'app avec la session locale, même expirée, puis rafraîchir en arrière-plan), un `.catch` qui passe `ready` à vrai, et un test hors ligne au démarrage dans la check-list de chaque build.
- **Complexité** : S. **Risque** : moyen, car il touche l'authentification. À tester avec un jeton expiré.

### P1 : importants (observés sur l'appareil)

- **P1-A · Le panier disparaît si Android recrée l'écran.** [observé + code] Après un changement de taille de texte, le panier rempli était vide. `CartProvider` le garde en mémoire seulement (commentaire : « In memory for now »). Cela arrivera aussi quand Android ferme l'app en arrière-plan, par exemple pendant que le client vérifie un message. **Recommandation** : persister le panier (AsyncStorage) avec une date d'expiration. Complexité S.
- **P1-B · Barre d'état invisible sur le profil et la fiche restaurant.** [observé] Captures `12-profil-barre-etat.jpg` et `04-restaurant.jpg` : l'heure et les icônes restent gris foncé sur fond sombre. Cause probable : le `<StatusBar>` du layout racine réimpose le style sombre après le `setStatusBarStyle('light')` de l'écran. **Recommandation** : un `<StatusBar>` déclaratif par écran. Complexité S.
- **P1-C · Le menu est trié par ordre alphabétique.** [observé + code] On voit Boissons, Desserts, Entrées, Grillades, puis Plats tout en bas (captures `04` et `05`), à cause de `.order('category')` dans `core/api/restaurants.ts`. Le client doit tout faire défiler pour trouver le plat principal. **Recommandation** : un ordre logique par défaut (Entrées, Plats, Grillades, Accompagnements, Desserts, Boissons), puis plus tard un ordre choisi par le restaurant (changement de base, **à valider**). Complexité S pour l'ordre par défaut.
- **P1-D · Délais incohérents et peu crédibles.** [observé] La carte et la fiche affichent « 5–55 min ». La page Commander affiche « 23–28 min environ ». Un plat affiche « 5–5 min ». Une fourchette de 50 minutes ne dit rien. « 5–5 » est un défaut d'affichage. **Recommandation** : une seule source (l'estimation du checkout, préparation + trajet), afficher « 5 min » quand le minimum égale le maximum, et une fourchette de moins de 15 minutes. Complexité S à M.
- **P1-E · Le bandeau « Aucune connexion internet » masque l'en-tête.** [observé] Captures `03` et `05` : il recouvre le nom du restaurant dans la barre compacte, touche le bouton Partager et couvre les bulles de cuisine de l'accueil. Il est aussi apparu **en retard** : rien au premier affichage hors ligne (capture `02`). **Recommandation** : un bandeau intégré sous l'en-tête, qui pousse le contenu au lieu de le recouvrir, et `isInternetReachable` en plus de `isConnected`. Complexité S.
- **P1-F · Texte agrandi : la barre d'onglets casse.** [observé] Capture `13-accueil-texte-200.jpg` : à 200 %, les libellés sortent de la pilule et sont tronqués (« Comm… », « Messa… »). Aucun restaurant n'est visible sur le premier écran. Voir aussi P1-4. Complexité S pour les onglets.
- **P1-G · L'accueil, confirmé.** [observé] Capture `02-accueil.jpg` : même sans le module « Aujourd'hui seulement », le premier restaurant commence aux **deux tiers** de l'écran. Une fois défilée, la barre collante (bulles + puces) occupe **22 % de la hauteur** (capture `03`), et chaque carte fait environ 960 px, donc à peine 1,3 restaurant est visible à la fois. P1-3 ci-dessous passe de l'hypothèse au constat.

### P2 : observés sur l'appareil

- **« Casablanca, Casablanca »** en tête de l'accueil. Le lieu est collé à la ville par défaut alors qu'il vaut déjà « Casablanca » (`HomeTop.tsx`). [observé]
- **Icônes d'onglet actives illisibles** : le glyphe rempli perd son dessin. Profil devient un rond orange plein, Commandes et Messages des blocs (captures `10`, `11`, `12`). [observé] Utiliser des icônes « pleines » dessinées pour cela, ou garder le contour avec la couleur.
- **Toucher un plat ne fait rien.** Seuls la photo (agrandir) et « + » réagissent. Le réflexe des clients est d'ouvrir la fiche du plat. [observé]
- **Badges sur chaque plat** : « Halal » est vert sur tous les plats, ce qui n'apporte rien au Maroc. Il y a aussi « Végétarien », « Épicé » en rouge et « Contient : … ». C'est quatre lignes de méta par plat. [observé] Le filtre « Halal » en tête suffit. Ne garder sur la ligne que ce qui distingue le plat.
- **Icône « ? » orange** à côté du nom de certains plats (histoire du plat) : on ne comprend pas ce qu'elle fait. [observé]
- **Superposition en bas d'écran** après un ajout : toast « ajouté / Annuler » gris semi-transparent, barre panier noire et bouton « + » du plat suivant se chevauchent (capture `06`). P2-6 est confirmé. [observé]
- **Cartes dans des cartes au checkout** : chaque section est un cadre arrondi, avec dedans des tuiles encadrées et une icône orange dans un rond devant chaque titre (captures `08`, `09`). [observé] C'est le motif le plus « généré » de l'app.
- **Couleur de la barre panier** : noire, alors que le thème réserve l'accent orange au panier. Le bouton « + » de « Encore faim ? » est noir lui aussi. Deux couleurs d'action coexistent. [observé]
- **Panier** : le restaurant y est représenté par une initiale (« M ») alors que sa photo existe. [observé]
- **Champ téléphone vide au checkout** pour un client connecté (compte e-mail). Il faudrait le mémoriser après la première commande. [observé]
- **Icône « Mon pays d'origine »** : des couverts barrés, qui veulent habituellement dire « pas de repas ». [observé]
- **Photos de démonstration sans rapport** : un burger pour un restaurant nigérian, des saucisses « Jimmy Dean » pour un marocain. Ce sont des données, pas du design, mais ce sont les photos qui vendent. Avant le lancement, chaque table a besoin d'une vraie photo de ses plats. [observé]

### P3 : observés

- **Mode sombre** : le thème par défaut est « clair » même si le téléphone est en sombre (`ThemeProvider`, préférence initiale `'light'`). Le mode sombre n'est accessible que dans les Réglages de l'app. C'est un choix défendable, à confirmer. [observé + code]
- **Carte bancaire « bientôt disponible »** : elle occupe la moitié de la section paiement. Une ligne discrète suffirait tant qu'elle n'est pas active. [observé]
- **« En 1 geste »**, à droite de « Encore faim ? » : une étiquette qui n'apporte pas d'information. [observé]
- **Le bas des listes passe sous les boutons système** Android, sur la fiche restaurant (capture `05`). [observé]

### P1 : importants (relevés dans le code)

#### P1-1 · Une erreur réseau s'affiche comme un écran vide (espaces livreur et restaurant)

- **Écrans** : `(driver)/caisse.tsx` et `(vendor)/carte.tsx` [code]. Aussi `(driver)/historique.tsx` et `(vendor)/ma-table.tsx` [hypothèse : aucun cas d'erreur trouvé].
- **Problème** : la liste vide (`ListEmptyComponent`) s'affiche dès que le chargement est fini, même s'il a **échoué**. Le livreur sans réseau lit alors « aucun encaissement aujourd'hui ».
- **Cause** : seul `isPending` est testé, jamais `isError`.
- **Impact** : sur l'écran d'argent du livreur, une information fausse crée de la méfiance et des litiges (« l'app dit que je ne dois rien »). Côté restaurant, une carte qui semble vide peut pousser à recréer des plats.
- **Recommandation** : un état d'erreur partagé (titre, cause en ligne ou hors ligne, bouton Réessayer) dans `src/ui`, utilisé partout. L'Accueil en a déjà un (`ErrorState`) qu'on peut généraliser.
- **Complexité** : S. **Risque de régression** : faible.

#### P1-2 · Accepter ou refuser une commande : aucun retour pendant l'envoi

- **Écran** : `(vendor)/vendeur.tsx`, cartes « Nouvelle commande » [code].
- **Problème** : « Accepter » et « Refuser » sont des `Pressable` bruts, sans état de chargement ni désactivation pendant la requête. Les boutons de l'étape suivante, eux, utilisent `Button` avec `loading`.
- **Impact** : en plein service, avec un réseau lent, le restaurateur tape deux ou trois fois sans savoir si c'est pris en compte. C'est l'action la plus importante de son application.
- **Recommandation** : passer par `Button` (variantes adaptées au fond accent) avec `loading`, ajouter un retour haptique de succès et une mise à jour optimiste du statut.
- **Complexité** : S. **Risque** : faible.

#### P1-3 · Trop de blocs avant le premier restaurant sur l'Accueil

- **Écran** : `(client)/index.tsx` [hypothèse, à mesurer sur capture].
- **Problème** : avant la première carte, on empile salutation et lieu, recherche, carte de localisation, « Commander à nouveau », « Aujourd'hui seulement » (grande carte) et « Ce soir, comme à Dakar », bulles de cuisines, puces de filtres, puis le titre « Ouvert maintenant ».
- **Impact probable** : sur un écran de 6 pouces, la liste commence sous la ligne de flottaison. Le nouveau client, qui n'a rien à « recommander », voit surtout des modules.
- **Recommandation** : hiérarchiser selon le client. Le nouveau client voit la recherche, son origine, puis les tables. Le client fidèle voit « Commander à nouveau » en premier. La carte de localisation doit fusionner avec la ligne du lieu.
- **Références Mobbin à analyser en phase 2** : DoorDash (accueil = cartes directement), Wolt.
- **Complexité** : M. **Risque** : moyen, car l'ordre change les clics vers chaque module ; à suivre dans les analytics.

#### P1-4 · Taille du texte plafonnée à 140 %

- **Fichier** : `theme/typography.ts` (`MAX_FONT_SCALE = 1.4`), appliqué par `Text` [code].
- **Problème** : WCAG 1.4.4 demande que le texte reste utilisable à 200 %. iOS propose des tailles d'accessibilité bien au-delà.
- **Impact** : une partie du public (parents de la diaspora, personnes malvoyantes) règle de grands caractères. L'app les ignore au-delà de 1,4×.
- **Recommandation** : monter à 2× pour le texte courant et garder 1,4× seulement pour les éléments contraints (onglets, badges, prix sur photo). Il faut vérifier chaque écran à 2× sur appareil.
- **Complexité** : M (surtout de la vérification). **Risque** : moyen, car des mises en page peuvent casser.

### P2 : améliorations significatives

#### P2-1 · Couleurs en dur qui contournent le thème

- **Fichiers** : `(client)/profil.tsx` (`BRAND`, `HEADER = '#1d1410'` et 5 autres teintes), `(vendor)/vendeur.tsx` (`#3cbf73`, `#9d8f86`), `(driver)/caisse.tsx` (`HEADER`), `(client)/messages.tsx` (carte « en direct » `#121212`, `#f0a37e`, `#ea6d38`), `(auth)/connexion.tsx` [code]. 68 valeurs au total.
- **Problème** : la bande sombre chaude (`#1d1410`) est un vrai **élément d'identité**, mais elle est recopiée de fichier en fichier au lieu d'être un rôle du thème. En mode sombre, elle est presque identique au fond (`#111113`) et la bande ne se détache plus [hypothèse].
- **Recommandation** : ajouter des rôles au thème (`band`, `onBand`, `onBandMuted`, `live`), puis supprimer les valeurs en dur.
- **Complexité** : S à M. **Risque** : faible, si on compare les captures avant et après.

#### P2-2 · Neuf écrans chargent avec un spinner centré

- **Écrans** : commandes, messages, conversation, notifications, favoris, adresses, suivi de commande, avis, retour d'authentification [code].
- **Problème** : seuls l'Accueil et le Restaurant ont des skeletons. Ailleurs, un `ActivityIndicator` occupe un écran vide.
- **Nuance** : le cache persisté limite ce cas au **premier** chargement ou à un cache effacé. L'impact est réel mais moins fréquent qu'il n'y paraît.
- **Recommandation** : un skeleton par forme de contenu (ligne de liste, carte de commande, bulle de message), avec le même délai de 300 ms. Composants : `ui/Skeleton`.
- **Complexité** : M. **Risque** : faible.

#### P2-3 · Invitations à se connecter dans des boîtes système

- **Écrans** : Restaurant (favori, contacter), Plat, Avis… [code : 30 `Alert.alert` au total, dont plusieurs invitations à se connecter].
- **Problème** : une boîte grise Android ou iOS avec « Annuler / Se connecter » interrompt sans expliquer le bénéfice. Elle ne ressemble pas à DiaTable.
- **Recommandation** : une feuille « Connectez-vous pour… » réutilisable, avec le bénéfice, la connexion par téléphone en un geste et un retour automatique à l'action demandée après connexion. Garder `Alert` pour les confirmations destructives (refuser une commande), qui est son bon usage.
- **Complexité** : M. **Risque** : faible.

#### P2-4 · Aucun test automatisé ni contrôle visuel du mobile

- **Constat** [code] : zéro test dans `apps/mobile`. Les 86 tests couvrent `core` et le web.
- **Impact** : chaque lot de refonte risque des régressions silencieuses, par exemple un bouton qui disparaît dans un état rare.
- **Recommandation** : en phase 4, des tests de rendu des composants partagés (Button, ListRow, états vides et erreurs) et une check-list de captures par écran.
- **Complexité** : M.

#### P2-5 · Valeurs d'espacement arithmétiques

- **Constat** [code] : par exemple `radii.lg + 4`, `space[3] + 2`, `paddingHorizontal: 6`, `minWidth: 22`. Il y a 225 littéraux d'espacement ou de rayon.
- **Impact** : de petits écarts de 2 à 4 pt entre écrans, typiques d'une interface « presque cohérente ».
- **Recommandation** : compléter l'échelle si un besoin est réel (par exemple `radii.xl = 20`), sinon revenir aux pas existants.
- **Complexité** : S par écran, à faire au fil de la refonte.

#### P2-6 · Profondeur visuelle mal maîtrisée [hypothèse]

- **Constat** : la barre d'onglets flottante (ombre de 18 pt), la CartBar et la LiveOrderBar flottantes, les pastilles sur les photos (`shadowSoft`) et les cartes de checkout (`SectionCard`) produisent plusieurs couches d'élévation simultanées en bas de l'Accueil.
- **Risque** : l'empilement en bas d'écran (onglets + panier + commande en cours) cache du contenu et dilue l'action principale.
- **À vérifier** sur capture avec un panier rempli et une commande en cours.

### P3 : finitions

- **P3-1 · Barre d'onglets flottante sur Android** [code]. La pilule flottante suit iOS 26 et des apps comme OpenTable ou Crumbl (vues sur Mobbin). Sur Android, Material 3 attend une barre ancrée. À trancher en phase 3 : on peut garder une identité commune, mais en le décidant consciemment.
- **P3-2 · Libellés d'onglets en 11 pt et badge en 11 pt** [code]. C'est en dessous du minimum de 12 pt que l'échelle s'impose (« nothing under 12 pt »).
- **P3-3 · Reanimated installé mais quasi inutilisé** [code]. Ce n'est pas un problème en soi. Les futures animations liées aux gestes (feuilles, glisser pour accepter) devraient l'utiliser plutôt que `Animated`.
- **P3-4 · Pas d'arabe ni de RTL** [code]. Le français convient au public principal (diaspora francophone). L'arabe serait un choix produit, pas un oubli. La mise en page devrait toutefois éviter les marges gauche/droite figées pour rester compatible.
- **P3-5 · Identifiant de commande `#A1B2C3D4`** [code]. Il est affiché au restaurant et au livreur. Huit caractères hexadécimaux sont difficiles à dire au téléphone. Un numéro court du jour (« n° 14 ») serait plus humain, mais cela touche la base : il faudra votre accord.

---

## 5. Lecture « interface générée par IA »

Signes vérifiés dans le code :

| Signe | Présent ? | Détail |
|---|---|---|
| Dégradés décoratifs | faible | 4 usages, tous fonctionnels (voile sur photo pour lire le texte) |
| Cartes dans des cartes | à vérifier | `SectionCard` du checkout contient des `ChoiceTile` encadrées |
| Badges omniprésents | non | Utilisés pour les statuts seulement |
| Glassmorphism | non | |
| Icônes décoratives sans fonction | faible | Chaque `SectionCard` du checkout a une icône devant son titre : c'est un motif répété, typique |
| Titres géants | non | Plus grand style : 28 pt |
| Textes marketing génériques | à vérifier | Les salutations (« Bonsoir, Dina ») sont sympathiques mais prennent la place la plus visible de l'accueil |
| Interface de tableau de bord web adaptée | partiel | L'espace restaurant ouvre sur 3 KPI (commandes, gains, en cours) avant les commandes, ce qui ressemble à un dashboard. En service, les commandes devraient passer en premier. |

**Verdict** : l'app **n'a pas l'air générée** au sens habituel. Le risque est plutôt l'inverse : une interface **propre mais neutre** (« Net »), dont l'identité tient à quelques modules (passeport, plats du jour) et à une couleur d'accent. La phase 3 doit décider jusqu'où porter la culture culinaire dans le visuel (photo, typographie, matière), sans folklore.

---

## 6. Fluidité et performance perçue

| Mécanisme | État | Commentaire |
|---|---|---|
| Cache local persisté | en place | Stale-while-revalidate via TanStack Query |
| Préchargement | en place | Onglets voisins, restaurant au toucher |
| Optimistic UI | partiel | Favoris oui. Changements de statut côté restaurant : à vérifier (P1-2) |
| Skeletons | partiel | 2 écrans sur 11 listes (P2-2) |
| Pagination | en place | Accueil, avis |
| Hors ligne | en place | Bandeau et actions rejouées |
| Listes virtualisées | partiel | 11 fichiers avec `FlatList`, 39 avec `ScrollView`. L'écran restaurant (menu long) est un `ScrollView` : correct jusqu'à environ 60 plats, à mesurer au-delà. |
| Transitions | en place | Glissement latéral de 280 ms, modales par le bas, décalage entre onglets |

Rien ne justifie une réarchitecture. Les gains viendront de l'**homogénéité des états** (chargement, erreur, vide), pas de nouvelles techniques.

---

## 7. Accessibilité

- **[code] Bien** : rôles et états sur les boutons, `accessibilityRole="header"` sur les titres, onglets en `tablist` / `tab` avec `selected`, réduction des animations respectée, contrastes calculés.
- **[code] À corriger** : la taille de texte plafonnée (P1-4) et les libellés en 11 pt (P3-2).
- **[hypothèse] À vérifier sur appareil** :
  - ordre de lecture TalkBack sur les cartes restaurant (photo + texte + bouton favori) ;
  - annonce des changements de statut de commande (pas de `accessibilityLiveRegion` trouvé) ;
  - accès au champ OTP au lecteur d'écran.
- **[code] Couleur seule** : les statuts du restaurant sont distingués par la couleur de la pastille, mais le libellé est toujours écrit, donc c'est conforme.

---

## 8. Priorités proposées

1. **Corrections sans débat, avant toute refonte** (petites, sans changement de design) :
   - P0-1 (prix du panier) ;
   - P0-2 (blocage au lancement) ;
   - P1-A (panier perdu) ;
   - P1-B (barre d'état) ;
   - P1-C (ordre du menu par défaut) ;
   - P1-D (délais) ;
   - P1-1 (erreurs affichées comme vides) ;
   - P1-2 (accepter une commande sans retour).
2. **Compléter l'inspection** des espaces restaurant et livreur, avec un compte de test de chaque rôle.
3. **Phase 2 (benchmark Mobbin)** ciblée sur 5 écrans : Accueil, Restaurant, Checkout, Suivi de commande, Commandes du restaurant. Le livreur sera traité avec des références d'apps de chauffeurs (iOS seulement sur Mobbin).
4. **Phase 3** : trois directions artistiques, dont une question centrale : « Net » neutre amélioré, ou identité culinaire assumée.
5. **Ensuite**, rôles de couleur manquants (P2-1), états partagés (P2-2), feuille de connexion (P2-3) et texte agrandi (P1-4), dans le lot « fondations ».
