import { describe, expect, it } from 'vitest';
import { revenueBars } from './dashboard.logic';
import { revenueColumnLayout } from './revenue-column.logic';

const row = (netExpected: string | null, approvedReports = 1, date = '2026-11-10') => ({ date, netExpected, approvedReports });

describe('daily revenue columns', () => {
    it('keeps missing days distinct from approved zero revenue', () => {
        const result = revenueColumnLayout(revenueBars([row(null, 0), row('100', 0), row('0')]));
        expect(result.columns.map(c => c.kind)).toEqual(['missing', 'missing', 'zero']);
        expect(result.columns.every(c => c.height === 0)).toBe(true);
    });
    it('uses a common scale and a zero baseline for positive and negative values', () => {
        const result = revenueColumnLayout(revenueBars([row('100'), row('-100'), row('50')]));
        const [positive, negative, half] = result.columns;
        expect(result.zeroY).toBe(50);
        expect(positive.top + positive.height).toBeCloseTo(result.zeroY);
        expect(negative.top).toBe(result.zeroY);
        expect(negative.height).toBeCloseTo(positive.height);
        expect(half.height).toBeCloseTo(positive.height / 2);
    });
    it('preserves exact money text beyond Number safe integer range', () => {
        const value = '999999999999999999999999';
        const result = revenueColumnLayout(revenueBars([row(value)]));
        expect(result.columns[0].netExpected).toBe(value);
        expect(result.columns[0].height).toBeGreaterThan(0);
        expect(result.columns[0].height).toBeLessThanOrEqual(100);
    });
    it('supports an empty range and a negative-only range', () => {
        expect(revenueColumnLayout([]).columns).toEqual([]);
        const result = revenueColumnLayout(revenueBars([row('-100')]));
        expect(result.zeroY).toBe(0);
        expect(result.columns[0].kind).toBe('negative');
        expect(result.columns[0].height).toBeGreaterThan(0);
    });
});
