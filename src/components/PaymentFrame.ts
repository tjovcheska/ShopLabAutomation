import { expect, type FrameLocator, type Locator, type Page } from '@playwright/test';
import type { TestCard } from '../data/cards';

// The card form lives in an <iframe> (/embed/payment), a separate document.
// Page locators don't reach inside it: everything goes through a
// FrameLocator, which works like page.getBy... but scoped to that document.
export class PaymentFrame {
  readonly frame: FrameLocator;
  readonly form: Locator;
  readonly cardNumberInput: Locator;
  readonly expiryInput: Locator;
  readonly cvcInput: Locator;
  readonly payButton: Locator;
  readonly declinedError: Locator;
  readonly status: Locator;

  constructor(readonly page: Page) {
    // Found by the iframe's title, which is also what screen readers announce.
    this.frame = page.frameLocator('iframe[title="Payment form"]');
    this.form = this.frame.getByRole('form', { name: 'Card details' });
    this.cardNumberInput = this.form.getByLabel('Card number');
    this.expiryInput = this.form.getByLabel('Expiry (MM/YY)');
    this.cvcInput = this.form.getByLabel('CVC');
    this.payButton = this.form.getByRole('button', { name: /^Pay \$/ });
    // The frame has its own hidden Next.js route announcer (role="alert"),
    // so the real error is found inside the form.
    this.declinedError = this.form.getByRole('alert');
    // "Payment approved: Visa ending in 4242."
    this.status = this.frame.getByRole('status');
  }

  // The frame is a separate React app with its own hydration marker; typing
  // before it is ready is fine, but clicking "Pay" too early can do nothing.
  async waitUntilReady(): Promise<void> {
    await this.frame.locator('html[data-hydrated="true"]').waitFor();
  }

  async pay(card: TestCard): Promise<void> {
    await this.waitUntilReady();
    await this.cardNumberInput.fill(card.number);
    await this.expiryInput.fill(card.expiry);
    await this.cvcInput.fill(card.cvc);
    await this.payButton.click();
  }

  // ---- Assertions ---------------------------------------------------------

  /** The field exists, but in another document: page.getBy... finds nothing, the frame does. */
  async expectCardFieldOnlyInsideFrame(): Promise<void> {
    await expect(this.page.getByLabel('Card number')).toHaveCount(0);
    await expect(this.cardNumberInput).toBeVisible();
  }

  async expectDeclined(): Promise<void> {
    await expect(this.declinedError).toHaveText('Your card was declined.');
  }

  /** e.g. "Payment approved: Visa ending in 4242." */
  async expectApproved(cardEnding?: string): Promise<void> {
    await expect(this.status).toContainText(
      cardEnding ? `Payment approved: Visa ending in ${cardEnding}.` : 'Payment approved',
    );
  }
}

