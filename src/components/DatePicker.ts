import type { Locator, Page } from '@playwright/test';
import { addBusinessDays, formatLongDate, formatMonthYear, monthsBetween } from '../utils/dates';

// Checkout's delivery date picker: a button that opens a calendar dialog.
// Days are buttons named like "Wednesday, November 25, 2026"; days that
// can't be chosen (weekends, too soon, too far ahead) are disabled.
export class DatePicker {
  readonly openButton: Locator;
  readonly calendar: Locator;
  readonly previousMonthButton: Locator;
  readonly nextMonthButton: Locator;

  constructor(readonly page: Page) {
    this.openButton = page.getByRole('button', { name: 'Delivery date' });
    this.calendar = page.getByRole('dialog', { name: 'Choose delivery date' });
    this.previousMonthButton = this.calendar.getByRole('button', { name: 'Previous month' });
    this.nextMonthButton = this.calendar.getByRole('button', { name: 'Next month' });
  }

  // The month grid is a table named after the month ("November 2026").
  month(date: Date): Locator {
    return this.calendar.getByRole('table', { name: formatMonthYear(date) });
  }

  day(date: Date): Locator {
    return this.calendar.getByRole('button', { name: formatLongDate(date), exact: true });
  }

  async open(): Promise<void> {
    await this.openButton.click();
  }

  // Opens the calendar (it starts on the current month), moves forward to
  // the date's month, and clicks the day.
  async select(date: Date): Promise<void> {
    await this.open();
    for (let i = 0; i < monthsBetween(new Date(), date); i++) {
      await this.nextMonthButton.click();
    }
    // Waiting for the month is not a check, it's a sync point: the click
    // below must not hit the previous month's grid.
    await this.month(date).waitFor();
    await this.day(date).click();
  }

  // "Deliver in N business days", weekends skipped. Returns the chosen date
  // so the test can assert on it.
  async selectBusinessDaysAhead(count: number): Promise<Date> {
    const date = addBusinessDays(count);
    await this.select(date);
    return date;
  }
}
