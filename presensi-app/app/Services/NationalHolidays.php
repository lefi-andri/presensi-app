<?php

namespace App\Services;

class NationalHolidays
{
    private ?array $years = null;

    public function forYear(int $year): array
    {
        $this->years ??= json_decode(file_get_contents(resource_path('data/indonesia-national-holidays.json')), true, flags: JSON_THROW_ON_ERROR)['years'];

        return $this->years[$year] ?? ['official' => false, 'source' => null, 'days' => []];
    }
}
