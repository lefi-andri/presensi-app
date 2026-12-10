<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    protected $attributes = ['registration_status' => 'approved', 'registration_source' => 'legacy'];

    public function registrationReviewer(): BelongsTo
    {
        return $this->belongsTo(self::class, 'registration_reviewed_by');
    }

    public function isApproved(): bool
    {
        return $this->registration_status === 'approved';
    }

    public function registrationMessage(): string
    {
        return $this->registration_status === 'rejected'
            ? 'Pendaftaran akun Anda ditolak. Hubungi admin perusahaan untuk informasi lebih lanjut.'
            : 'Akun Anda menunggu validasi dan verifikasi admin. Silakan login setelah akun disetujui.';
    }

    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasRoles, LogsActivity, Notifiable;

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->useLogName('users')
            ->logOnly(['name', 'email', 'email_verified_at'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges();
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'registration_reviewed_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
