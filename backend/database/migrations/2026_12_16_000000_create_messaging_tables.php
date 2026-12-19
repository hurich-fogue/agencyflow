<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('user_one_id');
            $table->unsignedBigInteger('user_two_id');
            $table->timestamps();
            $table->unique(['agency_id', 'id']);
            $table->unique(['agency_id', 'user_one_id', 'user_two_id']);
            $table->foreign(['agency_id', 'user_one_id'])->references(['agency_id', 'id'])->on('users')->cascadeOnDelete();
            $table->foreign(['agency_id', 'user_two_id'])->references(['agency_id', 'id'])->on('users')->cascadeOnDelete();
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agency_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('conversation_id');
            $table->unsignedBigInteger('sender_id');
            $table->unsignedBigInteger('recipient_id');
            $table->text('body');
            $table->timestamp('read_at')->nullable()->index();
            $table->timestamps();
            $table->foreign(['agency_id', 'conversation_id'])->references(['agency_id', 'id'])->on('conversations')->cascadeOnDelete();
            $table->foreign(['agency_id', 'sender_id'])->references(['agency_id', 'id'])->on('users')->cascadeOnDelete();
            $table->foreign(['agency_id', 'recipient_id'])->references(['agency_id', 'id'])->on('users')->cascadeOnDelete();
            $table->index(['agency_id', 'conversation_id', 'created_at']);
            $table->index(['agency_id', 'recipient_id', 'read_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversations');
    }
};
