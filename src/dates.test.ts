import { describe, expect, it } from 'vitest';
import { parseISO } from 'date-fns';
import {
    dateDifference,
    nearestWorkingDay,
    parseDateUnit,
    shiftDate,
    upcomingCzechHolidays,
} from './dates.js';

describe('date calculator', () => {
    it('counts calendar, working, weekend days, and Czech holidays in a span', () => {
        // 2026-09-25 (Fri) to 2026-09-29 (Tue) includes Sat 26, Sun 27, and Mon 28 (St. Wenceslas Day)
        const diff = dateDifference(parseISO('2026-09-25'), parseISO('2026-09-29'), false);
        expect(diff.days).toBe(4);
        expect(diff.weekendDays).toBe(2);
        expect(diff.weekdayHolidayCount).toBe(1);
        expect(diff.workingDays).toBe(1);
        expect(diff.holidays).toHaveLength(1);
        expect(diff.holidays[0]?.date).toBe('2026-09-28');
        expect(diff.holidays[0]?.weekend).toBe(false);
    });

    it('handles same-day spans with and without includeEnd', () => {
        const excluded = dateDifference(parseISO('2026-10-05'), parseISO('2026-10-05'), false);
        expect(excluded.days).toBe(0);
        expect(excluded.workingDays).toBe(0);
        expect(excluded.weekendDays).toBe(0);

        const included = dateDifference(parseISO('2026-10-05'), parseISO('2026-10-05'), true);
        expect(included.days).toBe(1);
        expect(included.workingDays).toBe(1);
    });

    it('finds nearest working days around holidays and weekends', () => {
        // 2026-09-28 is a Monday Czech public holiday (St. Wenceslas Day)
        const prev = nearestWorkingDay(parseISO('2026-09-28'), -1);
        const next = nearestWorkingDay(parseISO('2026-09-28'), 1);
        expect(prev.getDate()).toBe(25);
        expect(next.getDate()).toBe(29);
    });

    it('shifts working days skipping Czech holidays', () => {
        const shifted = shiftDate(parseISO('2026-09-25'), 1, 'workingDays', 1);
        expect(shifted.getDate()).toBe(29);
    });

    it('lists upcoming Czech public holidays across year boundaries', () => {
        const list = upcomingCzechHolidays(parseISO('2026-12-20'), 4);
        expect(list).toHaveLength(4);
        expect(list[0]?.date).toBe('2026-12-24');
        expect(list[0]?.daysAway).toBe(4);
        expect(list[3]?.date).toBe('2027-01-01');
    });

    it('parses date units with fallback', () => {
        expect(parseDateUnit('workingDays')).toBe('workingDays');
        expect(parseDateUnit('invalid')).toBe('days');
    });
});
