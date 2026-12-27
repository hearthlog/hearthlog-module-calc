import { describe, expect, it } from 'vitest';
import { calculateIncome, INCOME_DEFAULTS, parseIncomeInputs, tariffCapStatus, validateIncomeInputs } from './income.js';

describe('income calculator', () => {
    it('calculates monthly and annual summaries', () => {
        const result = calculateIncome(INCOME_DEFAULTS);
        expect(result.monthlyRevenue).toBe(21 * 7000);
        expect(result.annualRevenue).toBe(21 * 7000 * 12);
        expect(result.takeHome).toBeGreaterThan(0);
        expect(result.shares).toHaveLength(4);
        const totalShare = result.shares.reduce((sum, item) => sum + item.share, 0);
        expect(totalShare).toBeCloseTo(1, 5);
    });

    it('tracks progress toward the 2,000,000 Kč flat-rate cap', () => {
        const under = tariffCapStatus(1_200_000);
        expect(under.tone).toBe('default');
        expect(under.overBy).toBe(0);
        expect(under.remaining).toBe(800_000);
        expect(under.fillRatio).toBeCloseTo(0.6, 5);

        const near = tariffCapStatus(1_750_000);
        expect(near.tone).toBe('warning');
        expect(near.overBy).toBe(0);

        const over = tariffCapStatus(2_250_000);
        expect(over.tone).toBe('negative');
        expect(over.overBy).toBe(250_000);
        expect(over.fillRatio).toBe(1);
    });

    it('sanitizes and validates inputs', () => {
        expect(parseIncomeInputs({ mdCount: -5, mdRate: 'bad' })).toEqual(INCOME_DEFAULTS);
        expect(validateIncomeInputs({ mdCount: 20, mdRate: 8000 })).toBeNull();
        expect(validateIncomeInputs({ mdCount: -1, mdRate: 8000 })).not.toBeNull();
    });
});
