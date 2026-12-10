<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 150);
            $table->string('category', 50)->default('Pengumuman');
            $table->text('body');
            $table->dateTime('publish_at')->index();
            $table->dateTime('published_at')->nullable()->index();
            $table->timestamps();
        });
        Schema::create('announcement_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('announcement_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->dateTime('read_at')->nullable();
            $table->timestamps();
            $table->unique(['announcement_id', 'user_id']);
            $table->index(['user_id', 'read_at']);
        });
        Schema::create('push_devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('personal_access_token_id')->constrained('personal_access_tokens')->cascadeOnDelete();
            $table->string('token')->unique();
            $table->timestamps();
        });
        Schema::create('announcement_pushes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('announcement_notification_id')->constrained()->cascadeOnDelete();
            $table->foreignId('push_device_id')->constrained()->cascadeOnDelete();
            $table->string('status')->default('pending')->index();
            $table->string('ticket_id')->nullable();
            $table->string('error')->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->dateTime('next_attempt_at')->nullable();
            $table->dateTime('sent_at')->nullable();
            $table->timestamps();
            $table->unique(['announcement_notification_id', 'push_device_id'], 'announcement_push_device_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('announcement_pushes');
        Schema::dropIfExists('push_devices');
        Schema::dropIfExists('announcement_notifications');
        Schema::dropIfExists('announcements');
    }
};
