import type { DateRange, DateRangePreset } from '@/types/domain';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns the current date components in Asia/Kolkata (UTC+05:30).
 */
export function getNowISTComponents(now: Date = new Date()): {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hours: number;
  minutes: number;
  seconds: number;
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
} {
  const istTime = new Date(now.getTime() + IST_OFFSET_MS);
  return {
    year: istTime.getUTCFullYear(),
    month: istTime.getUTCMonth() + 1,
    day: istTime.getUTCDate(),
    hours: istTime.getUTCHours(),
    minutes: istTime.getUTCMinutes(),
    seconds: istTime.getUTCSeconds(),
    dayOfWeek: istTime.getUTCDay(),
  };
}

export function formatISODate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getTodayIST(now: Date = new Date()): string {
  const { year, month, day } = getNowISTComponents(now);
  return formatISODate(year, month, day);
}

export function getCurrentTimeIST(now: Date = new Date()): string {
  const { hours, minutes, seconds } = getNowISTComponents(now);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function addDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatISODate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Resolves a DateRangePreset into inclusive YYYY-MM-DD bounds in Asia/Kolkata.
 * Uses Monday-Sunday as the default reporting week.
 */
export function resolveDateRangePreset(
  preset: Exclude<DateRangePreset, 'CUSTOM'>,
  now: Date = new Date(),
  weekStartsOnMonday: boolean = true,
): DateRange {
  const today = getTodayIST(now);
  const { year, month, dayOfWeek } = getNowISTComponents(now);

  switch (preset) {
    case 'TODAY':
      return { startDate: today, endDate: today };
    case 'YESTERDAY': {
      const yest = addDays(today, -1);
      return { startDate: yest, endDate: yest };
    }
    case 'THIS_WEEK': {
      const diffToStart = weekStartsOnMonday ? (dayOfWeek === 0 ? 6 : dayOfWeek - 1) : dayOfWeek;
      const startDate = addDays(today, -diffToStart);
      const endDate = addDays(startDate, 6);
      return { startDate, endDate };
    }
    case 'LAST_WEEK': {
      const diffToStart = weekStartsOnMonday ? (dayOfWeek === 0 ? 6 : dayOfWeek - 1) : dayOfWeek;
      const thisWeekStart = addDays(today, -diffToStart);
      const startDate = addDays(thisWeekStart, -7);
      const endDate = addDays(startDate, 6);
      return { startDate, endDate };
    }
    case 'THIS_MONTH': {
      const startDate = formatISODate(year, month, 1);
      const endDate = formatISODate(year, month, getDaysInMonth(year, month));
      return { startDate, endDate };
    }
    case 'LAST_MONTH': {
      const prevMonth = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;
      const startDate = formatISODate(prevYear, prevMonth, 1);
      const endDate = formatISODate(prevYear, prevMonth, getDaysInMonth(prevYear, prevMonth));
      return { startDate, endDate };
    }
    case 'THIS_YEAR':
      return {
        startDate: formatISODate(year, 1, 1),
        endDate: formatISODate(year, 12, 31),
      };
    case 'LAST_YEAR':
      return {
        startDate: formatISODate(year - 1, 1, 1),
        endDate: formatISODate(year - 1, 12, 31),
      };
  }
}

export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${String(d).padStart(2, '0')} ${months[m - 1] ?? ''} ${y}`;
}
