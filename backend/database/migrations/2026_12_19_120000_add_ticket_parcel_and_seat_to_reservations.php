<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reservations', function (Blueprint $table) {
            if (! Schema::hasColumn('reservations', 'parcel_id')) {
                $table->unsignedBigInteger('parcel_id')->nullable()->after('customer_id');
            }
            if (! Schema::hasColumn('reservations', 'seat_number')) {
                $table->string('seat_number', 32)->nullable()->after('seat_count');
            }
        });

        if (! Schema::hasIndex('reservations', 'reservations_agency_id_parcel_id_index')) {
            Schema::table('reservations', fn (Blueprint $table) => $table->index(['agency_id', 'parcel_id']));
        }

        if (DB::getDriverName() === 'mysql') {
            $hasForeign = DB::table('information_schema.TABLE_CONSTRAINTS')
                ->where('CONSTRAINT_SCHEMA', DB::getDatabaseName())
                ->where('TABLE_NAME', 'reservations')
                ->where('CONSTRAINT_NAME', 'reservations_agency_id_parcel_id_foreign')
                ->exists();

            if (! $hasForeign) {
                Schema::table('reservations', function (Blueprint $table) {
                    $table->foreign(['agency_id', 'parcel_id'])
                        ->references(['agency_id', 'id'])
                        ->on('parcels')
                        ->restrictOnDelete();
                });
            }
        }
    }

    public function down(): void
    {
        Schema::table('reservations', function (Blueprint $table) {
            $table->dropForeign(['agency_id', 'parcel_id']);
            $table->dropIndex(['agency_id', 'parcel_id']);
            $table->dropColumn(['parcel_id', 'seat_number']);
        });
    }
};
