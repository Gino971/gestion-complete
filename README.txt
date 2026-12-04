Gestion Tournoi Tarot — tournois de tarot
===================================

Version Sites : https://gestion-complete.timelyshrew32.chatgpt.site
Version GitHub Pages : https://gino971.github.io/gestion-tournoi-tarot/
Applications Mac et Windows : https://github.com/Gino971/gestion-tournoi-tarot/releases/latest

Gestion des joueurs, tirage et placements, saisie des scores, classements,
rotations optimisées, permutations avec historique, récapitulatif des répétitions
sur le plan complet hors serpentin, fiches individuelles A4 et arbitrage.

La bibliothèque contient les six fascicules d’arbitrage. Les documents peuvent
être recherchés, ajoutés, remplacés, retirés et restaurés depuis les archives.

Les données personnelles ne sont pas publiées avec le site. Dans le navigateur,
les joueurs, scores et documents ajoutés restent sur l’appareil. Utiliser les
commandes Sauvegarde et Restauration pour transférer des données ou les conserver.
Il n’y a pas de synchronisation automatique entre appareils.

Sur Mac, impression directe à une imprimante configurée dans le système, avec
choix des copies et papier A4 ordinaire. Dans un navigateur, l’impression et le
partage du PDF utilisent les fonctions proposées par ce navigateur.

Installation
------------
Mac Intel : télécharger le fichier mac-x64.dmg de la dernière version.
Mac Apple Silicon : télécharger le fichier mac-arm64.dmg.
Windows : télécharger le fichier win-x64.exe.
Les applications Mac ne sont pas signées avec un certificat Apple Developer.
Si macOS bloque l’ouverture, utiliser Réglages système > Confidentialité et
sécurité > Ouvrir quand même après avoir vérifié l’origine du téléchargement.

Les mises à jour conservent les données des versions précédentes portant
l’identifiant gestion-tournoi-tarot. Effectuer une sauvegarde avant mise à jour.

Développement
-------------
Node.js 24 et npm. Depuis la racine du dépôt :
  npm ci --omit=optional
  npm start
  npm run check
  npm test
  npm run test:ui
  npm run build:web
  npm run build:mac -- --x64 --publish never
  npm run build:mac -- --arm64 --publish never
  npm run build:win -- --x64 --publish never

Les fichiers PDF.js utilisés par le navigateur sont livrés dans le projet.
Pour les régénérer depuis la dépendance verrouillée : npm run vendor:pdf.

Le dépôt ne contient pas les données de tournoi ni les listes de joueurs.
GitHub Actions publie Pages à chaque modification de main et produit les
installateurs pour les trois plateformes à chaque tag v*.

Maintenance et retour arrière
----------------------------
L’organisation des modules et les vérifications sont décrites dans DEVELOPPEMENT.txt.
La version stable avant nettoyage est conservée sous sauvegarde-stable-1.1.4
et dans la publication v1.1.4. Les sources et les installateurs restent récupérables.
