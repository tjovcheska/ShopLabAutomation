import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class AccountPage extends BasePage {
    // Selectors
    readonly welcomeMessage: Locator;

    constructor(page: Page) {
        super(page);

        this.welcomeMessage = this.page.getByRole('paragraph').filter({ hasText: /^Welcome back,/ });

    }

    async expectWelcomeMessageFor(name: string): Promise<void> {
        await expect(this.page).toHaveURL('/account');
        await expect(this.welcomeMessage).toHaveText(`Welcome back, ${name}!`); 
    }
}