# AgencyFlow

SaaS de gestion des agences de transport interurbain. Le dépôt contient une API Laravel 13 avec MySQL et un client React/TypeScript indépendant.

## Architecture

```text
frontend/  React 19 + TypeScript + Vite + Tailwind CSS + Recharts + Lucide
backend/   Laravel 13 REST API + Sanctum + Eloquent
MySQL 8    Données opérationnelles, abonnements et permissions
```

Les données d’exploitation sont rattachées à `agency_id`. Les modèles tenant utilisent une portée Eloquent fermée par défaut; le middleware d’authentification établit le tenant à partir de l’utilisateur, et les clés étrangères composées empêchent également de relier des enregistrements de deux agences. Les routes de plateforme Super Admin sont isolées des routes tenant.

## Interface

L’interface s’inspire de la structure Sneat pour les cartes, la sidebar verticale, la barre supérieure, les espacements et les états visuels. Le thème est adapté aux couleurs AgencyFlow. La licence MIT de Sneat est conservée dans `frontend/src/vendor/SNEAT-LICENSE-MIT.txt`.

## Modules livrés

- Authentification par jeton Sanctum, inscription d’agence et gestion des utilisateurs par rôle.
- Tableau de bord calculé depuis les opérations et paiements MySQL (revenus et réservations sur 12 mois, dépenses par catégorie, billets, chauffeurs, passagers, comparaison recettes/dépenses et destinations).
- CRUD paginé des voyages, véhicules, chauffeurs, clients, réservations, colis, dépenses et utilisateurs.
- Réservations transactionnelles avec contrôle de capacité, émission de billet et annulation.
- Historique de suivi des colis avec transitions d’état contrôlées.
- Paiements, plans Starter/Business/Premium, périodes d’essai, demandes d’abonnement avec confirmation manuelle par le Super Admin, notifications et gestion des agences.
- Interface responsive inspirée du dashboard HumDash (Hummingbird UI), avec thème clair/sombre et navigation adaptée aux permissions. La feuille HumDash et sa licence MIT sont incluses dans `frontend/src/vendor/`.

## Prérequis

- PHP 8.3+ avec `pdo_mysql`, extensions usuelles Laravel et Composer 2.
- MySQL 8+.
- Node.js 20.19+ et npm.

## Installation

1. Créez la base et un utilisateur MySQL local :

   ```sql
   CREATE DATABASE agencyflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'agencyflow'@'localhost' IDENTIFIED BY 'change-this-local-password';
   GRANT ALL PRIVILEGES ON agencyflow.* TO 'agencyflow'@'localhost';
   ```

2. Configurez le backend :

   ```bash
   cd backend
   cp .env.example .env
   # Renseignez DB_DATABASE, DB_USERNAME et DB_PASSWORD dans .env
   composer install
   php artisan key:generate
   php artisan migrate --seed
   php artisan serve
   ```

3. Configurez et lancez le frontend dans un autre terminal :

   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```

   L’interface est servie par Vite sur `http://localhost:5173` et l’API par Laravel sur `http://localhost:8000/api`. `FRONTEND_URL` dans `backend/.env` contrôle les origines CORS permises.

## Comptes de démonstration

`php artisan migrate --seed` crée des données d’exemple, notamment des paiements et voyages datés pour alimenter les graphiques :

- Espace agence : `admin@agencyflow.test` / `DemoPass2026!`
- Chauffeur : `driver@agencyflow.test` / `DemoPass2026!`
- Super administrateur : `platform@agencyflow.test` / `DemoPass2026!`

Les comptes et mots de passe de démonstration sont réservés au développement local. Changez-les et désactivez les comptes de démonstration avant tout déploiement.

## API principale

Toutes les routes sont préfixées par `/api`.

| Domaine | Routes |
| --- | --- |
| Authentification | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Tableau de bord | `GET /dashboard` |
| Opérations | `/trips`, `/reservations`, `/parcels`, `/customers` |
| Flotte | `/vehicles`, `/drivers`, `/drivers/{id}/availability`, `/drivers/{id}/trips` |
| Finance | `/payments`, `/expenses`, `/reports/financial`, `/billing/plans`, `/billing/subscription`, `/billing/subscriptions`, `/billing/payments`, `/billing/subscribe` |
| Équipe | `/users`, `/notifications` |
| Plateforme | `/super-admin/agencies`, `/super-admin/agencies/{id}/status`, `/super-admin/subscription-payments/{id}/status` |

Les listes acceptent `page` et `per_page` (maximum 100). Les routes métier requièrent un jeton `Authorization: Bearer …`, un rôle doté de la permission adaptée et un abonnement ou essai actif.

Les demandes d’abonnement sont créées en attente : en l’absence de clés de passerelle fournies, elles ne prétendent pas encaisser un paiement automatiquement. Le Super Admin confirme ou refuse manuellement le paiement reçu; la formule n’est activée qu’après confirmation.

## Vérification

```bash
cd backend && php artisan test
cd frontend && npm run lint && npm run build
```

Le backend utilise MySQL en configuration d’exemple. Pour lancer les tests d’intégration sur une base MySQL dédiée, configurez les variables `DB_*` correspondantes avant `php artisan test`.
