<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agencies', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('email')->nullable();
            $table->string('phone', 32)->nullable();
            $table->string('city')->nullable();
            $table->string('country', 2)->default('CM');
            $table->string('status')->default('active')->index();
            $table->timestamps();
        });

        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->boolean('is_system')->default(true);
            $table->timestamps();
        });

        Schema::create('permissions', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->timestamps();
        });

        Schema::create('permission_role', function (Blueprint $table) {
            $table->foreignId('role_id')->constrained()->cascadeOnDelete();
            $table->foreignId('permission_id')->constrained()->cascadeOnDelete();
            $table->primary(['role_id', 'permission_id']);
        });

        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->unsignedInteger('price_xaf');
            $table->unsignedSmallInteger('duration_days')->default(30);
            $table->json('features')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('agency_id')->nullable()->after('id')->constrained()->restrictOnDelete();
            $table->foreignId('role_id')->nullable()->after('agency_id')->constrained()->nullOnDelete();
            $table->string('phone', 32)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->unique(['agency_id', 'id']);
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->foreignId('plan_id')->constrained()->restrictOnDelete();
            $table->string('status')->default('active')->index();
            $table->timestamp('starts_at');
            $table->timestamp('ends_at')->index();
            $table->timestamps();
            $table->unique(['agency_id', 'id']);
            $table->index(['agency_id', 'status', 'ends_at']);
        });

        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->string('registration_number', 32);
            $table->string('make')->nullable();
            $table->string('model')->nullable();
            $table->unsignedSmallInteger('seats');
            $table->string('status')->default('active')->index();
            $table->timestamps();
            $table->unique(['agency_id', 'registration_number']);
            $table->unique(['agency_id', 'id']);
        });

        Schema::create('drivers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->nullable();
            $table->string('name');
            $table->string('phone', 32);
            $table->string('license_number', 64)->nullable();
            $table->date('license_expires_at')->nullable();
            $table->string('status')->default('active')->index();
            $table->timestamps();
            $table->unique(['agency_id', 'id']);
            $table->unique(['agency_id', 'license_number']);
            $table->unique(['agency_id', 'user_id']);
            $table->foreign(['agency_id', 'user_id'])->references(['agency_id', 'id'])->on('users')->restrictOnDelete();
        });

        Schema::create('driver_availabilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('driver_id');
            $table->timestamp('starts_at');
            $table->timestamp('ends_at');
            $table->string('status')->default('available');
            $table->string('note')->nullable();
            $table->timestamps();
            $table->foreign(['agency_id', 'driver_id'])->references(['agency_id', 'id'])->on('drivers')->cascadeOnDelete();
            $table->index(['agency_id', 'driver_id', 'starts_at', 'ends_at'], 'driver_availabilities_driver_period_index');
        });

        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->string('name');
            $table->string('phone', 32);
            $table->string('email')->nullable();
            $table->string('identity_number', 64)->nullable();
            $table->timestamps();
            $table->unique(['agency_id', 'id']);
            $table->unique(['agency_id', 'phone']);
        });

        Schema::create('trips', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->string('code', 32);
            $table->unsignedBigInteger('driver_id')->nullable();
            $table->unsignedBigInteger('vehicle_id')->nullable();
            $table->string('origin');
            $table->string('destination');
            $table->timestamp('departure_at')->index();
            $table->timestamp('arrival_at')->nullable();
            $table->unsignedInteger('ticket_price_xaf');
            $table->unsignedSmallInteger('seats_total');
            $table->string('status')->default('scheduled')->index();
            $table->timestamps();
            $table->unique(['agency_id', 'code']);
            $table->unique(['agency_id', 'id']);
            $table->index(['agency_id', 'departure_at', 'status']);
            $table->foreign(['agency_id', 'driver_id'])->references(['agency_id', 'id'])->on('drivers')->restrictOnDelete();
            $table->foreign(['agency_id', 'vehicle_id'])->references(['agency_id', 'id'])->on('vehicles')->restrictOnDelete();
        });

        Schema::create('reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('trip_id');
            $table->unsignedBigInteger('customer_id');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->string('code', 32);
            $table->unsignedSmallInteger('seat_count')->default(1);
            $table->unsignedInteger('total_amount_xaf');
            $table->string('status')->default('confirmed')->index();
            $table->timestamps();
            $table->unique(['agency_id', 'code']);
            $table->unique(['agency_id', 'id']);
            $table->index(['agency_id', 'trip_id', 'status']);
            $table->foreign(['agency_id', 'trip_id'])->references(['agency_id', 'id'])->on('trips')->restrictOnDelete();
            $table->foreign(['agency_id', 'customer_id'])->references(['agency_id', 'id'])->on('customers')->restrictOnDelete();
            $table->foreign(['agency_id', 'created_by'])->references(['agency_id', 'id'])->on('users')->restrictOnDelete();
        });

        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('reservation_id');
            $table->string('ticket_number', 40);
            $table->string('status')->default('valid')->index();
            $table->timestamp('issued_at');
            $table->timestamps();
            $table->unique(['agency_id', 'ticket_number']);
            $table->foreign(['agency_id', 'reservation_id'])->references(['agency_id', 'id'])->on('reservations')->cascadeOnDelete();
        });

        Schema::create('parcels', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->string('tracking_number', 40);
            $table->string('sender_name');
            $table->string('sender_phone', 32);
            $table->string('receiver_name');
            $table->string('receiver_phone', 32);
            $table->string('origin');
            $table->string('destination');
            $table->string('description')->nullable();
            $table->decimal('weight_kg', 8, 2)->nullable();
            $table->unsignedInteger('price_xaf');
            $table->string('status')->default('registered')->index();
            $table->timestamp('received_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamps();
            $table->unique(['agency_id', 'tracking_number']);
            $table->unique(['agency_id', 'id']);
        });

        Schema::create('parcel_tracking', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('parcel_id');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->string('status');
            $table->string('location')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
            $table->foreign(['agency_id', 'parcel_id'])->references(['agency_id', 'id'])->on('parcels')->cascadeOnDelete();
            $table->foreign(['agency_id', 'created_by'])->references(['agency_id', 'id'])->on('users')->restrictOnDelete();
            $table->index(['agency_id', 'parcel_id', 'created_at']);
        });

        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->string('category');
            $table->string('description');
            $table->unsignedInteger('amount_xaf');
            $table->date('spent_at')->index();
            $table->timestamps();
            $table->foreign(['agency_id', 'created_by'])->references(['agency_id', 'id'])->on('users')->restrictOnDelete();
            $table->index(['agency_id', 'spent_at', 'category']);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('reservation_id')->nullable();
            $table->unsignedBigInteger('parcel_id')->nullable();
            $table->unsignedBigInteger('subscription_id')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->string('reference', 64)->unique();
            $table->unsignedInteger('amount_xaf');
            $table->string('method');
            $table->string('status')->default('completed')->index();
            $table->timestamp('paid_at')->nullable()->index();
            $table->timestamps();
            $table->foreign(['agency_id', 'reservation_id'])->references(['agency_id', 'id'])->on('reservations')->restrictOnDelete();
            $table->foreign(['agency_id', 'parcel_id'])->references(['agency_id', 'id'])->on('parcels')->restrictOnDelete();
            $table->foreign(['agency_id', 'subscription_id'])->references(['agency_id', 'id'])->on('subscriptions')->restrictOnDelete();
            $table->foreign(['agency_id', 'created_by'])->references(['agency_id', 'id'])->on('users')->restrictOnDelete();
            $table->index(['agency_id', 'paid_at', 'status']);
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('agency_id')->nullable()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->string('title');
            $table->text('body');
            $table->json('data')->nullable();
            $table->timestamp('read_at')->nullable()->index();
            $table->timestamp('created_at')->useCurrent();
            $table->foreign(['agency_id', 'user_id'])->references(['agency_id', 'id'])->on('users')->cascadeOnDelete();
            $table->index(['agency_id', 'user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('parcel_tracking');
        Schema::dropIfExists('parcels');
        Schema::dropIfExists('tickets');
        Schema::dropIfExists('reservations');
        Schema::dropIfExists('trips');
        Schema::dropIfExists('customers');
        Schema::dropIfExists('driver_availabilities');
        Schema::dropIfExists('drivers');
        Schema::dropIfExists('vehicles');
        Schema::dropIfExists('subscriptions');
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['agency_id', 'id']);
            $table->dropConstrainedForeignId('role_id');
            $table->dropConstrainedForeignId('agency_id');
            $table->dropColumn(['phone', 'is_active']);
        });
        Schema::dropIfExists('plans');
        Schema::dropIfExists('permission_role');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
        Schema::dropIfExists('agencies');
    }
};
