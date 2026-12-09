// Calendar helpers for the checkout date picker.
//
// Dates use the machine's local time zone, like the browser running the
// tests (both run on the same machine). Times are set to midnight so only
// the calendar day matters.

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

// The date `count` business days (Mon–Fri) after `from`, skipping weekends.
// From a Friday, 1 business day ahead is Monday.
export function addBusinessDays(count: number, from: Date = new Date()): Date {
  const date = startOfDay(from);
  let added = 0;
  while (added < count) {
    date.setDate(date.getDate() + 1);
    if (!isWeekend(date)) added += 1;
  }
  return date;
}

// The next Saturday or Sunday after `from`.
export function nextWeekendDay(from: Date = new Date()): Date {
  const date = startOfDay(from);
  do {
    date.setDate(date.getDate() + 1);
  } while (!isWeekend(date));
  return date;
}

// "Wednesday, November 25, 2026": the accessible name of a calendar day.
export function formatLongDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// "November 2026": the calendar's month label.
export function formatMonthYear(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// How many "Next month" clicks it takes to get from `from` to `to`.
export function monthsBetween(from: Date, to: Date): number {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}
