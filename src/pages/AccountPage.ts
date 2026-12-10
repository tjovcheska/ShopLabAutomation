import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class AccountPage extends BasePage {
    // Selectors
    readonly welcomeMessage: Locator;
    readonly heading: Locator;
    readonly noProfilePicture: Locator;
    readonly profilePicture: Locator;
    readonly uploadButton: Locator;
    readonly profilePictureStatus: Locator;
    readonly accountEmail: Locator;

    constructor(page: Page) {
        super(page);

        this.welcomeMessage = this.page.getByRole('paragraph').filter({ hasText: /^Welcome back,/ });
        this.heading = this.page.getByRole('heading', { level: 1, name: 'Your account'});
        this.noProfilePicture = this.page.getByRole('img', { name: 'No profile picture'});
        this.profilePicture = this.page.getByLabel('Choose a profile picture');
        this.uploadButton = this.page.getByRole('button', { name: 'Upload picture'});
        this.profilePictureStatus = this.page.getByRole('status');
        this.accountEmail = this.page.getByTestId('account-email');
    }

    async open(): Promise<void> {
        await this.goto('/account');
    }

    /** Opens /account in a new tab of the same browser context (same cookies). */
    async openInNewTab(): Promise<AccountPage> {
        const accountPage = new AccountPage(await this.page.context().newPage());
        await accountPage.open();
        return accountPage;
    }

    async expectEmail(email: string): Promise<void> {
        await expect(this.accountEmail).toHaveText(email);
    }

    async expectWelcomeMessageFor(name: string): Promise<void> {
        await expect(this.page).toHaveURL('/account');
        await expect(this.welcomeMessage).toHaveText(`Welcome back, ${name}!`); 
    }

    async expectLoaded() {
        await expect(this.page).toHaveURL('/account');
        await expect(this.heading).toBeVisible();
    }

    async expectNoProfilePicture() {
        await expect(this.noProfilePicture).toBeVisible();
    }

    async uploadProfilePicture(filePath: string): Promise<void> {
        await this.profilePicture.setInputFiles(filePath);
        await this.uploadButton.click();
    }

    async expectProfilePicture(fileName: string): Promise<void> {
        await expect(this.profilePictureStatus).toHaveText(`Profile picture updated (${fileName}).`)
    }
}