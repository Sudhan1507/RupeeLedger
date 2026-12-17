import {
  addDays,
  formatDisplayDate,
  getDaysInMonth,
  getTodayIST,
  isLeapYear,
  resolveDateRangePreset,
} from '@/utils/date';

describe('Date utilities (Asia/Kolkata)', () => {
  it('resolves IST date across UTC midnight boundary', () => {
    // 2026-03-31T18:45:00Z is 2026-04-01T00:15:00+05:30 in IST
    const utcMoment = new Date('2026-03-31T18:45:00.000Z');
    expect(getTodayIST(utcMoment)).toBe('2026-04-01');
  });

  it('handles leap years and month boundaries', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2025)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);

    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2025, 2)).toBe(28);
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
  });

  it('resolves Monday-to-Sunday weekly ranges', () => {
    // 2026-12-16 is a Wednesday in IST
    const wed = new Date('2026-12-16T10:00:00+05:30');
    expect(resolveDateRangePreset('THIS_WEEK', wed, true)).toEqual({
      startDate: '2026-12-14',
      endDate: '2026-12-20',
    });
    expect(resolveDateRangePreset('LAST_WEEK', wed, true)).toEqual({
      startDate: '2026-12-07',
      endDate: '2026-12-13',
    });
  });

  it('formats display dates cleanly', () => {
    expect(formatDisplayDate('2026-12-16')).toBe('16 Dec 2026');
  });
});
