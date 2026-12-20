# HorizCom – application de recensement (Android)

Projet prêt à déposer sur GitHub pour fabriquer le fichier **HorizCom.apk** sans Android Studio.

## Obtenir l'APK (une seule fois, ensuite c'est automatique)
1. Créez un compte gratuit sur https://github.com/signup
2. Cliquez sur **+** (en haut à droite) puis **New repository**. Nom : `horizcom`. Choisissez **Public**. Cliquez **Create repository**.
3. Sur votre ordinateur, **décompressez** le fichier ZIP reçu.
4. Dans le dépôt, cliquez **uploading an existing file**, puis **glissez TOUT le contenu** du dossier décompressé (les dossiers `app` et `.github` et les fichiers `build.gradle`, `settings.gradle`, `gradle.properties`, `.gitignore`, `LISEZMOI.md`).
   - Le dossier `.github` est « caché » sur certains ordinateurs (Mac : touches Cmd + Maj + point). Il est indispensable : c'est lui qui lance la fabrication de l'APK.
5. Cliquez **Commit changes**.
6. Ouvrez l'onglet **Actions** : la ligne « Construire l'APK HorizCom » démarre toute seule (5 à 10 minutes). Quand elle est verte, c'est terminé.
7. Revenez sur l'onglet **Code**. Dans la colonne de droite, cliquez **Releases**, puis la dernière version, puis **HorizCom.apk** : c'est le **lien de téléchargement** à partager.

Si la ligne devient **rouge** : cliquez dessus, ouvrez l'étape en échec et envoyez-moi les dernières lignes d'erreur.

## Installer sur un téléphone
Ouvrez le lien dans le navigateur du téléphone, téléchargez `HorizCom.apk`, ouvrez-le et autorisez l'installation depuis cette source (« Installer quand même » si Google Play Protect affiche un avertissement).

## Premier essai conseillé (avant le vrai recensement)
- Enregistrer 3 ou 4 personnes, dont une avec un numéro déjà utilisé et une avec la même photo.
- Exporter Excel et Word depuis l'onglet Membres et les ouvrir sur ordinateur.
- Synchroniser 2 téléphones en mode Wi-Fi, puis en mode Bluetooth (onglet Synchro).

## Mises à jour
Pour chaque modification, remplacez les fichiers concernés dans le dépôt : GitHub fabrique un nouvel APK. Il s'installe **par-dessus** l'ancien sans perdre les fiches (même clé de signature).

## Sécurité
La clé de signature (`app/horizcom.keystore`) est dans le projet pour que les mises à jour s'installent par-dessus l'ancienne version. Avec un dépôt public, n'importe qui pourrait la voir : ne publiez jamais cette application sur le Play Store avec cette clé.
