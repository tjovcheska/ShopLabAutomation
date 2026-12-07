import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { AccountPage } from "./AccountPage";
import { uniqueEmail } from "../utils/unique";

export type NewUser = {
    name: string,
    email: string,
    password: string,
    confirmPassword: string
};

export class RegisterPage extends BasePage {
    // Selectors
    readonly form: Locator;
    readonly nameInput: Locator;
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly confirmPasswordInput: Locator;
    readonly submitButton: Locator;

    constructor(page: Page) {
        super(page);

        this.form = page.getByRole('form', { name: 'Create account' });
        this.nameInput = this.form.getByLabel('Full name');
        this.emailInput = this.form.getByLabel('Email');
        this.passwordInput = this.form.getByLabel('Password');
        this.confirmPasswordInput = this.form.getByLabel('Confirm password');
        this.submitButton = this.form.getByRole('button', { name: 'Create account '});
    }

    async open(): Promise<void> {
        await this.goto('/register');
    }

    async fillForm(user: Partial<NewUser>): Promise<void> {
        if (user.name !== undefined) await this.nameInput.fill(user.name);
        if (user.email !== undefined) await this.emailInput.fill(user.email);
        if (user.password !== undefined) await this.passwordInput.first().fill(user.password);
        if (user.confirmPassword !== undefined) await this.confirmPasswordInput.last().fill(user.confirmPassword);
    }

    async submit(): Promise<void> {
        await this.submitButton.click();
    }

    async register(user: NewUser): Promise<AccountPage> {
        await this.fillForm(user);
        await this.submit();
        return new AccountPage(this.page);
    }

    async registerNewCustomer(name: string): Promise<AccountPage> {
        await this.open();
        const accountPage = await this.register({
            name,
            email: uniqueEmail('customer'),
            password: 'Password123',
            confirmPassword: 'Password123'
        });

        await accountPage.expectLoaded();
        return accountPage;
    }
}