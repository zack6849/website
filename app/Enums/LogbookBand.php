<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * The amateur bands that have their own color on the radio map. Contact markers
 * (LogbookEntryResource) and the map legend (PageController) both read from
 * here, so adding a case is all it takes to give a band a color.
 *
 * Cases are listed in legend order.
 */
enum LogbookBand: string
{
    case Band160M = '160M';
    case Band80M = '80M';
    case Band40M = '40M';
    case Band30M = '30M';
    case Band20M = '20M';
    case Band17M = '17M';
    case Band15M = '15M';
    case Band12M = '12M';
    case Band10M = '10M';
    case Other = 'Other';

    public static function fromBand(?string $band): self
    {
        return self::tryFrom(strtoupper(trim((string) $band))) ?? self::Other;
    }

    /**
     * @return list<array{label: string, color: string}>
     */
    public static function legend(): array
    {
        return array_map(
            fn (self $band): array => ['label' => $band->value, 'color' => $band->color()],
            self::cases(),
        );
    }

    public function color(): string
    {
        return match ($this) {
            self::Band160M => '#1d4ed8',
            self::Band80M => '#2563eb',
            self::Band40M => '#0ea5e9',
            self::Band30M => '#f59e0b',
            self::Band20M => '#f97316',
            self::Band17M => '#16a34a',
            self::Band15M => '#22c55e',
            self::Band12M => '#e11d48',
            self::Band10M => '#ef4444',
            self::Other => '#64748b',
        };
    }
}
