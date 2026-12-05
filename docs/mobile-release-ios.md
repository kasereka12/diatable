# Publier l'app DiaTable sur l'App Store

Commandes à lancer depuis `apps/mobile`. Node 24 requis.

## 1. Comptes (une fois)

- Compte Apple Developer (99 $/an) : https://developer.apple.com/programs/
- Compte Expo : https://expo.dev/signup

```sh
npx eas login
npx eas init          # crée le projet EAS et ajoute extra.eas.projectId dans app.json (à commiter)
```

## 2. Variables de l'app pour les builds (une fois par environnement)

Le fichier `.env` n'est pas envoyé aux serveurs de build. Déclarer les variables publiques
dans EAS (les mêmes valeurs que `apps/mobile/.env`) :

```sh
npx eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value "https://<projet>.supabase.co" --visibility plaintext
npx eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<clé publique>" --visibility plaintext
npx eas env:create --environment production --name EXPO_PUBLIC_SITE_URL --value "https://<site>" --visibility plaintext
npx eas env:create --environment production --name GOOGLE_MAPS_ANDROID_API_KEY --value "<clé>" --visibility sensitive
```

Refaire la même chose avec `--environment development` et `--environment preview` pour les builds de test.

## 3. Avant chaque envoi

- Base : migrations appliquées jusqu'à la dernière, fonctions redéployées
  (`create-order`, `estimate-delivery`, `delete-account`, toutes avec `--no-verify-jwt`).
- Un parcours complet testé sur un vrai iPhone avec un build `preview` (pas Expo Go) :
  commande client, acceptation vendeur, course livreur, remise avec code, suppression de compte.

## 4. Build et envoi

```sh
npx eas build -p ios --profile production     # gère certificats et provisioning automatiquement
npx eas submit -p ios --latest                # envoie vers App Store Connect / TestFlight
```

Tester d'abord sur TestFlight, puis soumettre à la validation depuis App Store Connect.

## 5. Fiche App Store Connect

- Politique de confidentialité (URL publique) et URL de support.
- Captures iPhone 6,9" et 6,5".
- « App Privacy » : données collectées = nom, e-mail, téléphone, adresse de livraison,
  position (livreurs pendant une course), historique de commandes.
- Notes pour la validation (en anglais) :
  - comptes de démonstration : un client, un vendeur, un livreur (catalogue de test) ;
  - paiement en espèces à la livraison uniquement (biens physiques, pas d'achat intégré) ;
  - position en arrière-plan : seulement pour les livreurs pendant une course active,
    pour que la table et le client suivent la livraison ; arrêtée dès la remise ;
  - suppression du compte : Profil → Mon compte → Supprimer mon compte.
