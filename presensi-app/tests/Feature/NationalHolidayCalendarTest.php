<?php

use App\Models\User;
use App\Services\NationalHolidays;
use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->travelTo(CarbonImmutable::parse('2026-12-09 08:00:00', 'Asia/Jakarta'));
    config(['attendance.holidays' => [], 'attendance.work_days' => [1, 2, 3, 4, 5]]);
    $this->user = User::factory()->create();
});

it('supplies named national markers and official sources to web and mobile without changing office settings', function () {
    $this->actingAs($this->user)->get('/jadwal-kerja?month=2026-12')->assertInertia(fn (Assert $page) => $page
        ->where('schedule.days.24.nationalHoliday', 'Hari Natal')
        ->where('schedule.days.24.isWorkDay', true)
        ->where('schedule.days.23.nationalHoliday', null)
        ->where('schedule.nationalHolidaySource.official', true));
    $this->getJson('/api/v1/work-schedule?month=2026-12')->assertOk()
        ->assertJsonPath('data.days.24.nationalHoliday', 'Hari Natal')->assertJsonPath('data.settings.holidays', []);
    $this->getJson('/api/v1/work-schedule?month=2027-12')->assertJsonPath('data.days.25.nationalHoliday', 'Isra Mikraj Nabi Muhammad SAW');
    $this->getJson('/api/v1/work-schedule?month=2026-08')->assertJsonPath('data.days.16.nationalHoliday', 'Hari Kemerdekaan Republik Indonesia');
});

it('keeps month boundaries and reference years distinct from official national dates', function () {
    $this->actingAs($this->user)->getJson('/api/v1/work-schedule?month=2026-11')->assertJsonCount(30, 'data.days')
        ->assertJsonMissing(['nationalHoliday' => 'Hari Natal']);
    $this->getJson('/api/v1/work-schedule?month=2028-01')->assertJsonPath('data.nationalHolidaySource.official', false)
        ->assertJsonPath('data.days.0.nationalHoliday', fn ($name) => is_string($name) && str_contains(mb_strtolower($name), 'baru'));
    $provider = app(NationalHolidays::class);
    expect($provider->forYear(2026)['days'])->toHaveCount(17)
        ->and($provider->forYear(2027)['days'])->toHaveCount(18)
        ->and($provider->forYear(1999)['days'])->toBe([]);
});
