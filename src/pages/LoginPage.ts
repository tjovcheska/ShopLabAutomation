import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class LoginPage extends BasePage {
    // Selectors
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly submitButton: Locator;
    readonly errorMessage: Locator;

    constructor(page: Page) {
        super(page);

        this.emailInput = this.page.getByLabel('Email');
        this.passwordInput = this.page.getByLabel('Password');
        this.submitButton = this.page.getByRole('button', { name: 'Log in' });
        this. errorMessage = this.page.getByRole('form', { name: 'Log in'}).getByRole('alert');
    }

    async open(): Promise<void> {
        await this.goto('/login');
    }

    async login(email: string, password: string): Promise<void> {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.submitButton.click();
    }

    async expectLoginError(message: string): Promise<void> {
        await expect(this.errorMessage).toHaveText(message);
        await expect(this.page).toHaveURL('/login');
    }
}