import { expect, type Locator, type Page } from '@playwright/test';
import { CustomSelect } from '../components/CustomSelect';
import { DatePicker } from '../components/DatePicker';
import { PaymentFrame } from '../components/PaymentFrame';
import type { TestCard } from '../data/cards';
import { formatLongDate } from '../utils/dates';
import { BasePage } from './BasePage';

export interface ShippingAddress {
  fullName: string;
  address: string;
  city: string;
  postalCode: string;
  /** The native <select>'s visible label, e.g. "United States" */
  country: string;
  /** The custom dropdown's option, e.g. "Illinois" */
  region: string;
}

export type DeliveryMethod = 'Standard' | 'Express';

export type CheckoutStep = 'Shipping address' | 'Delivery options' | 'Payment' | 'Review';

// The checkout wizard: Shipping › Delivery › Payment › Review.
// One method per step; each fills the step and moves on. The tricky
// controls (custom select, date picker, payment iframe) are components.
export class CheckoutPage extends BasePage {
  /** The current step's heading: "Shipping address", "Delivery options", "Payment"... */
  readonly stepHeading: Locator;
  readonly nextButton: Locator;

  // Step 1: shipping
  readonly fullNameInput: Locator;
  readonly addressInput: Locator;
  readonly cityInput: Locator;
  readonly postalCodeInput: Locator;
  readonly countrySelect: Locator;
  readonly regionSelect: CustomSelect;

  // Step 2: delivery
  readonly deliveryMethods: Locator;
  readonly datePicker: DatePicker;

  // Step 3: payment (in an iframe)
  readonly paymentFrame: PaymentFrame;
  /** Outside the frame: the page confirms the payment too. */
  readonly paymentApproved: Locator;

  constructor(page: Page) {
    super(page);
    this.stepHeading = page.getByRole('main').getByRole('heading', { level: 2 });
    this.nextButton = page.getByRole('button', { name: 'Next' });

    this.fullNameInput = page.getByLabel('Full name');
    // exact: "Apartment, suite, etc." would also match a partial "Address".
    this.addressInput = page.getByLabel('Address', { exact: true });
    this.cityInput = page.getByLabel('City');
    this.postalCodeInput = page.getByLabel('Postal code');
    // A real <select>: selectOption() works on it directly.
    this.countrySelect = page.getByLabel('Country');
    // A <div>-based dropdown: needs clicks (see CustomSelect).
    this.regionSelect = new CustomSelect(page, 'State / region');

    this.deliveryMethods = page.getByRole('group', { name: /^Delivery method/ });
    this.datePicker = new DatePicker(page);

    this.paymentFrame = new PaymentFrame(page);
    this.paymentApproved = page.getByTestId('payment-approved');
  }

  async open(): Promise<void> {
    await this.goto('/checkout');
  }

  // The radio's name includes price and description, so match the start.
  deliveryMethod(method: DeliveryMethod): Locator {
    return this.deliveryMethods.getByRole('radio', { name: new RegExp(`^${method} delivery`) });
  }

  async next(): Promise<void> {
    await this.nextButton.click();
  }

  // ---- Step 1: shipping, one action per method ----------------------------

  async fillAddressFields(address: ShippingAddress): Promise<void> {
    await this.fullNameInput.fill(address.fullName);
    await this.addressInput.fill(address.address);
    await this.cityInput.fill(address.city);
    await this.postalCodeInput.fill(address.postalCode);
  }

  /** A real <select>: selectOption() picks by the visible label. */
  async selectCountry(country: string): Promise<void> {
    await this.countrySelect.selectOption({ label: country });
  }

  /** A <div> dropdown: selectOption() doesn't work, so open it and click the option. */
  async selectRegion(region: string): Promise<void> {
    await this.regionSelect.open();
    await expect(this.regionSelect.listbox).toBeVisible();
    await this.regionSelect.option(region).click();
  }

  /** Step 1 of 4 in one call. Leaves the wizard on the Delivery step. */
  async fillShipping(address: ShippingAddress): Promise<void> {
    await this.fillAddressFields(address);
    // Country first: the region list depends on it.
    await this.selectCountry(address.country);
    await this.selectRegion(address.region);
    await this.next();
  }

  // ---- Step 2: delivery ---------------------------------------------------

  async selectDeliveryMethod(method: DeliveryMethod): Promise<void> {
    await this.deliveryMethod(method).check();
  }

  /** Picks a date N business days from today and returns it. */
  async selectDeliveryDate(businessDaysAhead: number): Promise<Date> {
    return this.datePicker.selectBusinessDaysAhead(businessDaysAhead);
  }

  /** Step 2 of 4 in one call. Leaves the wizard on the Payment step. Returns the chosen date. */
  async chooseDelivery(method: DeliveryMethod, businessDaysAhead: number): Promise<Date> {
    await this.selectDeliveryMethod(method);
    const date = await this.selectDeliveryDate(businessDaysAhead);
    await this.next();
    return date;
  }

  // ---- Step 3: payment ----------------------------------------------------

  /** Step 3 of 4. Pays inside the iframe; the test checks the outcome. */
  async pay(card: TestCard): Promise<void> {
    await this.paymentFrame.pay(card);
  }

  // ---- Assertions ---------------------------------------------------------

  /** The outside page confirms the payment too, not just the iframe. */
  async expectPaymentApproved(): Promise<void> {
    await expect(this.paymentApproved).toBeVisible();
  }

  async expectOnStep(step: CheckoutStep): Promise<void> {
    await expect(this.stepHeading).toHaveText(step);
  }

  /** The <select>'s value is the country code, e.g. "US". */
  async expectCountry(countryCode: string): Promise<void> {
    await expect(this.countrySelect).toHaveValue(countryCode);
  }

  async expectRegion(region: string): Promise<void> {
    await expect(this.regionSelect.trigger).toContainText(region);
  }

  async expectDeliveryMethod(method: DeliveryMethod): Promise<void> {
    await expect(this.deliveryMethod(method)).toBeChecked();
  }

  /** The date button shows the chosen date, e.g. "Monday, December 7, 2026". */
  async expectDeliveryDate(date: Date): Promise<void> {
    await expect(this.datePicker.openButton).toHaveText(formatLongDate(date));
  }
}
