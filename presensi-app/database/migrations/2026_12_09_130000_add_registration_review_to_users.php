<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('registration_source', 20)->default('legacy');
            $table->string('registration_status', 20)->default('approved')->index();
            $table->foreignId('registration_reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('registration_reviewed_at')->nullable();
            $table->text('registration_review_note')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('registration_reviewed_by');
            $table->dropIndex(['registration_status']);
            $table->dropColumn(['registration_source', 'registration_status', 'registration_reviewed_at', 'registration_review_note']);
        });
    }
};
