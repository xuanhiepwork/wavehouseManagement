import type { revenueBars } from './dashboard.logic';

export type RevenueBars = ReturnType<typeof revenueBars>;

// Keep money exact as BigInt; convert only bounded display coordinates.
export function revenueColumnLayout(rows: RevenueBars) {
    const values = rows.map(row => row.width !== null && row.netExpected !== null
        && /^-?\d+$/.test(row.netExpected) ? BigInt(row.netExpected) : null);
    let maximum = 0n;
    let minimum = 0n;
    for (const value of values) {
        if (value === null) continue;
        if (value > maximum) maximum = value;
        if (value < minimum) minimum = value;
    }
    const span = maximum > -minimum ? maximum : -minimum;
    const target = span === 0n ? 1n : (span + 3n) / 4n;
    const magnitude = 10n ** BigInt(target.toString().length - 1);
    const step = ([1n, 2n, 5n, 10n].find(n => n * magnitude >= target) ?? 10n) * magnitude;
    const upper = maximum > 0n || minimum === 0n ? 4n * step : 0n;
    const lower = minimum < 0n ? -4n * step : 0n;
    const position = (value: bigint) => Number((upper - value) * 100000n / (upper - lower)) / 1000;
    const zeroY = position(0n);
    const ticks: { value: string; y: number }[] = [];
    for (let tick = upper; tick >= lower; tick -= step) {
        ticks.push({ value: tick.toString(), y: position(tick) });
    }
    return {
        zeroY, ticks,
        columns: rows.map((row, i) => {
            const value = values[i];
            const y = value == null ? zeroY : position(value);
            return {
                ...row,
                kind: value == null ? 'missing' as const : value === 0n ? 'zero' as const : value < 0n ? 'negative' as const : 'positive' as const,
                top: Math.min(y, zeroY),
                height: Math.abs(y - zeroY),
            };
        }),
    };
}
