// Cooking dates are calendar days stored as 'YYYY-MM-DD' strings (Postgres `date`).
// All helpers work with the user's local calendar, never with UTC.

const DAY_MS = 24 * 60 * 60 * 1000;

const relativeFormat = new Intl.RelativeTimeFormat('ru', { numeric: 'auto' });
const dateFormat = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function parseDay(isoDay: string): Date {
  const [year = 0, month = 1, day = 1] = isoDay.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function daysSince(isoDay: string): number {
  // Math.round absorbs the hour lost or gained on daylight saving switches.
  return Math.round((parseDay(today()).getTime() - parseDay(isoDay).getTime()) / DAY_MS);
}

// "сегодня", "вчера", "5 дней назад", "3 недели назад", "2 месяца назад", ...
export function formatRelativeDay(isoDay: string): string {
  const days = daysSince(isoDay);

  if (days < 14) {
    return relativeFormat.format(-days, 'day');
  }
  if (days < 60) {
    return relativeFormat.format(-Math.floor(days / 7), 'week');
  }
  if (days < 365) {
    return relativeFormat.format(-Math.floor(days / 30), 'month');
  }
  return relativeFormat.format(-Math.floor(days / 365), 'year');
}

export function formatDay(isoDay: string): string {
  return dateFormat.format(parseDay(isoDay));
}
