<?php

namespace Database\Seeders;

use App\Models\Agency;
use App\Models\AgencyNotification;
use App\Models\Customer;
use App\Models\Driver;
use App\Models\Expense;
use App\Models\Parcel;
use App\Models\ParcelTracking;
use App\Models\Payment;
use App\Models\Permission;
use App\Models\Plan;
use App\Models\Reservation;
use App\Models\Role;
use App\Models\Subscription;
use App\Models\Ticket;
use App\Models\Trip;
use App\Models\User;
use App\Models\Vehicle;
use App\Support\TenantContext;
use Illuminate\Database\Seeder;

class AgencyFlowSeeder extends Seeder
{
    public function run(): void
    {
        $permissions = collect([
            'dashboard.view' => 'Consulter le tableau de bord',
            'vehicles.view' => 'Consulter les véhicules',
            'vehicles.manage' => 'Gérer les véhicules',
            'drivers.view' => 'Consulter les chauffeurs',
            'drivers.manage' => 'Gérer les chauffeurs',
            'trips.view' => 'Consulter les voyages',
            'trips.manage' => 'Gérer les voyages',
            'reservations.view' => 'Consulter les réservations',
            'reservations.manage' => 'Gérer les réservations',
            'customers.view' => 'Consulter les clients',
            'customers.manage' => 'Gérer les clients',
            'parcels.view' => 'Consulter les colis',
            'parcels.manage' => 'Gérer les colis',
            'payments.view' => 'Consulter les paiements',
            'payments.manage' => 'Gérer les paiements',
            'expenses.view' => 'Consulter les dépenses',
            'expenses.manage' => 'Gérer les dépenses',
            'users.manage' => 'Gérer les utilisateurs',
            'billing.manage' => 'Gérer l’abonnement',
            'reports.view' => 'Consulter les rapports financiers',
        ])->mapWithKeys(fn (string $name, string $slug): array => [
            $slug => Permission::query()->updateOrCreate(['slug' => $slug], ['name' => $name]),
        ]);
        $all = $permissions->keys()->all();
        $rolePermissions = [
            'super_admin' => $all,
            'agency_admin' => $all,
            'guichetier' => [
                'dashboard.view', 'trips.view', 'reservations.view', 'reservations.manage',
                'customers.view', 'customers.manage', 'payments.view', 'payments.manage',
            ],
            'comptable' => [
                'dashboard.view', 'payments.view', 'payments.manage', 'expenses.view',
                'expenses.manage', 'reports.view', 'billing.manage',
            ],
            'chauffeur' => ['dashboard.view', 'trips.view'],
            'agent_livraison' => ['dashboard.view', 'parcels.view', 'parcels.manage'],
        ];
        $roleNames = [
            'super_admin' => 'Super administrateur',
            'agency_admin' => 'Administrateur d’agence',
            'guichetier' => 'Guichetier',
            'comptable' => 'Comptable',
            'chauffeur' => 'Chauffeur',
            'agent_livraison' => 'Agent de livraison',
        ];
        $roles = [];

        foreach ($roleNames as $slug => $name) {
            $role = Role::query()->updateOrCreate(['slug' => $slug], ['name' => $name, 'is_system' => true]);
            $role->permissions()->sync($permissions->only($rolePermissions[$slug])->pluck('id'));
            $roles[$slug] = $role;
        }

        foreach ([
            [
                'name' => 'Starter',
                'slug' => 'starter',
                'price_xaf' => 10000,
                'features' => [
                    'Voyages, réservations et billets',
                    'Tableau de bord essentiel',
                    'Gestion des clients et des colis',
                    'Jusqu’à 3 utilisateurs',
                    'Support standard',
                ],
            ],
            [
                'name' => 'Business',
                'slug' => 'business',
                'price_xaf' => 20000,
                'features' => [
                    'Tous les modules Starter',
                    'Rapports financiers avancés',
                    'Messagerie interne',
                    'Jusqu’à 15 utilisateurs',
                    'Support prioritaire',
                ],
            ],
            [
                'name' => 'Premium',
                'slug' => 'premium',
                'price_xaf' => 35000,
                'features' => [
                    'Tous les modules Business',
                    'Rapports avancés et données consolidées',
                    'Utilisateurs illimités',
                    'Accompagnement dédié',
                    'Configuration personnalisée',
                ],
            ],
        ] as $plan) {
            Plan::query()->updateOrCreate(['slug' => $plan['slug']], [
                ...$plan,
                'duration_days' => 30,
                'is_active' => true,
            ]);
        }

        $agency = Agency::query()->updateOrCreate(
            ['slug' => 'agencyflow-demo'],
            [
                'name' => 'AgencyFlow Démo',
                'email' => 'demo@agencyflow.test',
                'phone' => '+237600000001',
                'city' => 'Douala',
                'country' => 'CM',
                'status' => 'active',
            ],
        );
        $admin = User::query()->updateOrCreate(
            ['email' => 'admin@agencyflow.test'],
            [
                'agency_id' => $agency->id,
                'role_id' => $roles['agency_admin']->id,
                'name' => 'Administrateur Démo',
                'phone' => '+237600000002',
                'password' => 'DemoPass2026!',
                'is_active' => true,
            ],
        );
        $chauffeur = User::query()->updateOrCreate(
            ['email' => 'driver@agencyflow.test'],
            [
                'agency_id' => $agency->id,
                'role_id' => $roles['chauffeur']->id,
                'name' => 'Paul Mbianda',
                'phone' => '+237600000003',
                'password' => 'DemoPass2026!',
                'is_active' => true,
            ],
        );
        User::query()->updateOrCreate(
            ['email' => 'platform@agencyflow.test'],
            [
                'agency_id' => null,
                'role_id' => $roles['super_admin']->id,
                'name' => 'Super administrateur',
                'password' => 'DemoPass2026!',
                'is_active' => true,
            ],
        );

        $starter = Plan::query()->where('slug', 'starter')->firstOrFail();
        app(TenantContext::class)->setAgencyId((int) $agency->id);
        $subscription = Subscription::query()->updateOrCreate(
            ['agency_id' => $agency->id, 'status' => 'active'],
            ['plan_id' => $starter->id, 'starts_at' => now()->subDays(5), 'ends_at' => now()->addDays(25)],
        );

        $driver = Driver::query()->updateOrCreate(
            ['agency_id' => $agency->id, 'license_number' => 'CM-DEMO-001'],
            ['user_id' => $chauffeur->id, 'name' => 'Paul Mbianda', 'phone' => '+237600000003', 'license_expires_at' => now()->addYear(), 'status' => 'active'],
        );
        $vehicle = Vehicle::query()->updateOrCreate(
            ['agency_id' => $agency->id, 'registration_number' => 'LT-001-AA'],
            ['make' => 'Toyota', 'model' => 'Coaster', 'seats' => 30, 'status' => 'active'],
        );
        $customer = Customer::query()->updateOrCreate(
            ['agency_id' => $agency->id, 'phone' => '+237600000004'],
            ['name' => 'Marie Essomba', 'email' => 'marie@example.test'],
        );

        foreach (range(11, 0) as $monthsAgo) {
            $month = now()->subMonths($monthsAgo)->startOfMonth();
            $departure = $monthsAgo === 0
                ? now()->addDays(3)->startOfHour()
                : $month->copy()->addDays(3)->setTime(8, 0);
            $trip = Trip::query()->updateOrCreate(
                ['agency_id' => $agency->id, 'code' => 'DEMO-TRIP-'.now()->subMonths($monthsAgo)->format('Ym')],
                [
                    'driver_id' => $driver->id,
                    'vehicle_id' => $vehicle->id,
                    'origin' => 'Douala',
                    'destination' => 'Yaoundé',
                    'departure_at' => $departure,
                    'arrival_at' => $departure->copy()->addHours(4),
                    'ticket_price_xaf' => 5000,
                    'seats_total' => 30,
                    'status' => $departure->isPast() ? 'completed' : 'scheduled',
                ],
            );
            $issuedAt = $monthsAgo === 0 ? now()->subDay() : $departure->copy()->subDays(2);
            $paidAt = $issuedAt;
            $reservation = Reservation::query()->updateOrCreate(
                ['agency_id' => $agency->id, 'code' => 'DEMO-'.now()->subMonths($monthsAgo)->format('Ym')],
                [
                    'trip_id' => $trip->id,
                    'customer_id' => $customer->id,
                    'created_by' => $admin->id,
                    'seat_count' => 2,
                    'total_amount_xaf' => 10000,
                    'status' => 'confirmed',
                ],
            );
            Ticket::query()->updateOrCreate(
                ['agency_id' => $agency->id, 'ticket_number' => 'DEMO-TKT-'.now()->subMonths($monthsAgo)->format('Ym')],
                ['reservation_id' => $reservation->id, 'status' => 'valid', 'issued_at' => $issuedAt],
            );
            Payment::query()->updateOrCreate(
                ['reference' => 'DEMO-PAY-'.now()->subMonths($monthsAgo)->format('Ym')],
                [
                    'agency_id' => $agency->id,
                    'reservation_id' => $reservation->id,
                    'created_by' => $admin->id,
                    'amount_xaf' => 10000,
                    'method' => 'mobile_money',
                    'status' => 'completed',
                    'paid_at' => $paidAt,
                ],
            );
            Expense::query()->updateOrCreate(
                ['agency_id' => $agency->id, 'description' => 'Carburant voyage démo '.$month->format('Y-m')],
                [
                    'created_by' => $admin->id,
                    'category' => 'Carburant',
                    'amount_xaf' => 2500,
                    'spent_at' => $monthsAgo === 0 ? now()->toDateString() : $month->copy()->addDays(2),
                ],
            );
        }

        $parcel = Parcel::query()->updateOrCreate(
            ['agency_id' => $agency->id, 'tracking_number' => 'AF-DEMO-TRACKING'],
            [
                'sender_name' => 'Paul Mbianda',
                'sender_phone' => '+237600000003',
                'receiver_name' => 'Marie Essomba',
                'receiver_phone' => '+237600000004',
                'origin' => 'Douala',
                'destination' => 'Yaoundé',
                'description' => 'Colis de démonstration',
                'weight_kg' => 2.5,
                'price_xaf' => 3000,
                'status' => 'in_transit',
            ],
        );
        ParcelTracking::query()->updateOrCreate(
            ['agency_id' => $agency->id, 'parcel_id' => $parcel->id, 'status' => 'in_transit'],
            ['created_by' => $admin->id, 'location' => 'Bafoussam', 'note' => 'En cours d’acheminement'],
        );
        AgencyNotification::query()->updateOrCreate(
            ['id' => 'a68af672-b959-44f5-81e2-8d0dd76e0b15'],
            [
                'agency_id' => $agency->id,
                'user_id' => $admin->id,
                'title' => 'Bienvenue sur AgencyFlow',
                'body' => 'Votre espace démo est prêt. Vous pouvez créer votre premier voyage.',
                'data' => ['type' => 'welcome'],
            ],
        );

        Payment::query()->updateOrCreate(
            ['reference' => 'DEMO-SUB-'.$subscription->id],
            [
                'agency_id' => $agency->id,
                'subscription_id' => $subscription->id,
                'created_by' => $admin->id,
                'amount_xaf' => $starter->price_xaf,
                'method' => 'mobile_money',
                'status' => 'completed',
                'paid_at' => now()->subDays(5),
            ],
        );
    }
}
