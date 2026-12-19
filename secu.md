# Rapport de sécurité AgencyFlow

Date: 2026-12-19

## Résumé

L’application a fait l’objet d’un audit ciblé. Les contrôles demandés ont été renforcés lorsque cela était possible dans ce workspace. Un dépôt Git n’est pas initialisé dans `/home/hurich-fogue/Documents/projet/agencyflow`, donc l’historique Git et la recherche historique de secrets ne peuvent pas être effectués dans cet emplacement. Composer n’est pas installé dans l’environnement d’exécution, donc un audit Composer fiable n’a pas pu être lancé. Le frontend n’a pas signalé de vulnérabilité en production avec `npm audit --omit=dev`.

## Constats de l’audit

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | backend/.env:4 | 4 | Debug mode previously enabled | 9/10 |
| 2 | 🟡 MEDIUM | backend/app/Http/Controllers/Api/PaymentController.php | 49,78-90 | Parcel payment amount could exceed the server-side parcel price | 9/10 |
| 3 | ⚪ LOW | backend/.env:5 | 5 | Local HTTP URL and forced HTTPS not configured for production; HTTPS deployment remains infrastructure-dependent | 9/10 |
| 4 | ⚪ LOW | backend/app/Models/User.php / backend/app/Http/Controllers/Api/AuthController.php | — | Password reset was previously absent; implementation now relies on signed/brokered expiring tokens | 8/10 |
| 5 | ⚪ LOW | backend/.env / application key | — | Git history unavailable; exposure cannot be proven or disproven and application key was rotated locally | 8/10 |

## Corrections appliquées

- Rotation locale de `APP_KEY`.
- Désactivation du debug dans le runtime local et l’exemple de configuration.
- Ajout de l’option `FORCE_HTTPS` et forçage HTTPS en production.
- En-têtes de durcissement HTTP: `HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` et `Cross-Origin-Opener-Policy`.
- Cookies de session configurés HttpOnly/SameSite; option Secure activable pour la production et chiffrement activable dans `.env.example`.
- Limitation renforcée des tentatives d’authentification et des demandes de réinitialisation.
- Réinitialisation de mot de passe ajoutée côté API avec jeton Laravel, expiration du broker configurée à 60 minutes, mot de passe fort et révocation des tokens Sanctum après reset.
- Page frontend de réinitialisation ajoutée.
- Vérification serveur du solde des paiements de colis contre `parcel.price_xaf`.
- Mots de passe d’inscription soumis à une politique serveur de 12 caractères avec majuscules, minuscules, chiffres et symboles.
- Les routes super administrateur restent protégées par Sanctum et `super_admin`.
- Le contexte tenant est dérivé de l’utilisateur authentifié et les modèles tenant refusent les créations sans contexte.
- Les valeurs utilisées par les paiements de réservation et les abonnements sont déjà chargées côté serveur plutôt que acceptées comme prix faisant foi.
- Aucun gestionnaire d’upload applicatif ou stockage direct de fichier n’a été trouvé dans le code backend. Aucun déclencheur n’est donc nécessaire; pour toute future fonctionnalité d’upload, ajouter une liste blanche MIME/extensive, une taille maximale, un stockage hors document-root et un renommage aléatoire.
- Aucun `dangerouslySetInnerHTML`, `innerHTML`, `document.write` ou écho Blade non échappé applicatif n’a été identifié. React échappe les valeurs affichées.
- Les requêtes ont été vérifiées principalement avec l’ORM Eloquent et des requêtes liées/paramétrées; aucun sink SQL injection confirmé.

## Authentification et CSRF

Le modèle actuel utilise des jetons Sanctum portés par `Authorization: Bearer`; il ne prétend pas être une connexion basée sur des cookies d’état. Dans ce modèle, la CSRF cookie-session n’est pas la frontière d’authentification, mais CORS doit rester restreint aux origines approuvées et les secrets/tokens ne doivent jamais être incorporés au frontend. Les cookies de session Laravel sont durcis; la production doit utiliser HTTPS et `SESSION_SECURE_COOKIE=true`. Une migration vers un flux Sanctum cookie HttpOnly avec CSRF serait recommandée si les jetons bearer sont remplacés.

## Secrets, Git et dépendances

- Aucun dépôt Git disponible: historique, suivi des clés et commits historiques non audités.
- Avant toute mise en production depuis un dépôt Git, initialiser/détacher le dépôt approprié, ajouter `.env`/secrets aux règles d’exclusion, vérifier tout l’historique et faire tourner chaque secret potentiellement partagé.
- `APP_KEY` runtime a été régénéré dans le fichier local. Toute donnée chiffrée ou session existante peut être invalidée.
- API keys tiers: aucune clé secrète front `VITE_*` n’a été identifiée; les secrets doivent rester hors du frontend et être lus depuis le serveur.
- `npm audit --omit=dev`: 0 vulnérabilité connue.
- Composer indisponible: audit Composer/packagist non effectué et mise à jour des dépendances backend non garantie.
- Tous les paquets frontend ont des usages identifiés dans le code: React, ReactDOM, React Router, Axios, Recharts, Lucide, Tailwind/Vite/Oxlint. Aucun paquet frontend manifestement orphelin n’a été supprimé pour éviter une rupture.

## HTTPS déployé

Le fichier `.env.example` fournit une configuration production HTTPS. Pour utiliser HTTPS en développement local, installer/configurer un certificat local et des URLs HTTPS; les URLs `http://localhost` restent nécessaires uniquement au serveur local, pas à une exposition réseau ou à la production. Les certificats et domaines doivent être configurés dans le reverse proxy ou le serveur web.

## Tests

- Frontend: build réussi.
- Frontend: lint réussi.
- Backend: suite complète réussie: 10 tests, 33 assertions.
- Test ciblé ajouté: paiement de colis supérieur au prix serveur rejeté.
- Test ciblé ajouté: demande de réinitialisation inconnue répond sans énumération.
- Syntaxe PHP vérifiée pour les fichiers de durcissement principaux.

## Actions restant à effectuer hors code

1. Héberger sur HTTPS avec certificat valide et HSTS.
2. Restaurer Git dans le dossier projet ou fournir un checkout Git, puis analyser tous les commits et branches.
3. Révoquer/renouveler toute clé ou mot de passe déjà partagé ou publié.
4. Installer Composer et exécuter `composer audit`, puis mettre à jour les dépendances backend vulnérables.
5. Configurer un fournisseur mail réel pour les liens de réinitialisation.
6. Restreindre DB_HOST/DB_USER/DB_NAME via un utilisateur MySQL dédié avec privilèges minimums et réseau privé.
