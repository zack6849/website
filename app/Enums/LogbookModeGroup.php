<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Groups of operating modes that share an icon on the radio map. Contact
 * markers (LogbookEntryResource) and the map legend (PageController) both read
 * from here. To add a group, add a case and its rules below, plus an SVG at
 * public/img/radio-icons/{value}.svg.
 *
 * Cases are listed in legend order; the value is the icon name.
 */
enum LogbookModeGroup: string
{
    case Phone = 'mode-phone';
    case Digital = 'mode-digital';
    case Sstv = 'mode-sstv';
    case Other = 'mode-other';

    public static function fromMode(?string $mode): self
    {
        $mode = strtoupper(trim((string) $mode));

        return match (true) {
            in_array($mode, ['SSB', 'USB', 'LSB', 'FM', 'AM'], true) => self::Phone,
            in_array($mode, ['FT8', 'FT4', 'JS8', 'VARA', 'RTTY'], true),
            str_starts_with($mode, 'PSK'),
            str_starts_with($mode, 'MFSK') => self::Digital,
            $mode === 'SSTV' => self::Sstv,
            default => self::Other,
        };
    }

    /**
     * @return list<array{label: string, icon: string}>
     */
    public static function legend(): array
    {
        return array_map(
            fn (self $group): array => ['label' => $group->label(), 'icon' => $group->icon()],
            self::cases(),
        );
    }

    /**
     * Place in the legend, from 0.
     */
    public function position(): int
    {
        return (int) array_search($this, self::cases(), true);
    }

    public function icon(): string
    {
        return $this->value;
    }

    public function label(): string
    {
        return match ($this) {
            // Hams say phone, which visitors would take for a telephone.
            self::Phone => 'Voice',
            self::Digital => 'Digital',
            self::Sstv => 'SSTV',
            self::Other => 'Other',
        };
    }
}
