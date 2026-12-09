import type { Locator, Page } from '@playwright/test';

// A dropdown built from <div>s instead of a native <select>, like checkout's
// "State / region". selectOption() only works on <select>, so it's driven
// the way a user does: click to open, click the option.
// ShopLab marks it up as an ARIA combobox + listbox, so roles still work.
export class CustomSelect {
  readonly trigger: Locator;
  readonly listbox: Locator;

  constructor(
    readonly page: Page,
    label: string,
  ) {
    this.trigger = page.getByRole('combobox', { name: label });
    // The open list has the same accessible name as its trigger.
    this.listbox = page.getByRole('listbox', { name: label });
  }

  option(name: string): Locator {
    return this.listbox.getByRole('option', { name, exact: true });
  }

  async open(): Promise<void> {
    await this.trigger.click();
  }

  async select(name: string): Promise<void> {
    await this.open();
    await this.option(name).click();
  }
}
