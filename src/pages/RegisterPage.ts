import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { AccountPage } from "./AccountPage";
import { uniqueEmail } from "../utils/unique";
import { authMessages, type RegisterField, VALID_PASSWORD } from "../data/auth";

export type NewUser = {
    name: string,
    email: string,
    password: string,
    confirmPassword: string
};

const ALL_FIELDS: RegisterField[] = ['name', 'email', 'password', 'confirmPassword'];

export class RegisterPage extends BasePage {
    // Selectors
    readonly form: Locator;
    readonly nameInput: Locator;
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly confirmPasswordInput: Locator;
    readonly submitButton: Locator;
    readonly logInLink: Locator;

    /** POSTs to /register (Server Action submissions), once recordSubmissions() runs. */
    private readonly submissions: string[] = [];

    constructor(page: Page) {
        super(page);

        this.form = page.getByRole('form', { name: 'Create account' });
        this.nameInput = this.form.getByLabel('Full name');
        this.emailInput = this.form.getByLabel('Email');
        // exact: "Password" would also match "Confirm password".
        this.passwordInput = this.form.getByLabel('Password', { exact: true });
        this.confirmPasswordInput = this.form.getByLabel('Confirm password');
        this.submitButton = this.form.getByRole('button', { name: 'Create account' });
        this.logInLink = this.form.getByRole('link', { name: 'Log in' });
    }

    /** /register, or /register?next=<next> (encoded) when `next` is given. */
    async open(next?: string): Promise<void> {
        await this.goto(next === undefined ? '/register' : `/register?next=${encodeURIComponent(next)}`);
    }

    fieldFor(field: RegisterField): Locator {
        return {
            name: this.nameInput,
            email: this.emailInput,
            password: this.passwordInput,
            confirmPassword: this.confirmPasswordInput,
        }[field];
    }

    async fillForm(user: Partial<NewUser>): Promise<void> {
        if (user.name !== undefined) await this.nameInput.fill(user.name);
        if (user.email !== undefined) await this.emailInput.fill(user.email);
        if (user.password !== undefined) await this.passwordInput.fill(user.password);
        if (user.confirmPassword !== undefined) await this.confirmPasswordInput.fill(user.confirmPassword);
    }

    async fillField(field: RegisterField, value: string): Promise<void> {
        await this.fieldFor(field).fill(value);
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
            password: VALID_PASSWORD,
            confirmPassword: VALID_PASSWORD
        });

        await accountPage.expectLoaded();
        return accountPage;
    }

    /** Starts recording form submissions to the server (POST /register). */
    recordSubmissions(): void {
        this.page.on('request', (request) => {
            if (request.method() === 'POST' && new URL(request.url()).pathname === '/register') {
                this.submissions.push(request.url());
            }
        });
    }

    // ---- Assertions ---------------------------------------------------------

    async expectLoaded(next?: string): Promise<void> {
        await expect(this.page).toHaveURL(next === undefined ? '/register' : `/register?next=${encodeURIComponent(next)}`);
        await expect(this.form).toBeVisible();
    }

    /** The field is marked invalid and its description is the error message. */
    async expectFieldError(field: RegisterField, message: string): Promise<void> {
        await expect(this.fieldFor(field)).toHaveAttribute('aria-invalid', 'true');
        // The password's description also holds the hint, so match the message as a substring there.
        await expect(this.fieldFor(field)).toHaveAccessibleDescription(field === 'password' ? new RegExp(escapeRegExp(message)) : message);
    }

    async expectFieldValid(field: RegisterField): Promise<void> {
        await expect(this.fieldFor(field)).not.toHaveAttribute('aria-invalid', 'true');
    }

    /** Exactly these fields show these errors; every other field is valid. */
    async expectFieldErrors(errors: Partial<Record<RegisterField, string>>): Promise<void> {
        for (const field of ALL_FIELDS) {
            const message = errors[field];
            if (message === undefined) await this.expectFieldValid(field);
            else await this.expectFieldError(field, message);
        }
    }

    /** The form was refused in the browser: still on /register, nothing posted to the server. */
    async expectNotSubmitted(): Promise<void> {
        await expect(this.page).toHaveURL('/register');
        expect(this.submissions, 'POST /register requests').toEqual([]);
    }

    async expectFormKeeps(values: Partial<NewUser>): Promise<void> {
        for (const [field, value] of Object.entries(values) as [RegisterField, string][]) {
            await expect(this.fieldFor(field)).toHaveValue(value);
        }
    }

    async expectEmailTaken(): Promise<void> {
        await expect(this.page).toHaveURL('/register');
        await this.expectFieldError('email', authMessages.emailTaken);
    }

    async expectPasswordHint(): Promise<void> {
        await expect(this.passwordInput).toHaveAccessibleDescription(new RegExp(escapeRegExp(authMessages.passwordHint)));
    }

    /** Both passwords are masked; the email field is an email input the browser can autofill. */
    async expectInputTypes(): Promise<void> {
        await expect(this.passwordInput).toHaveAttribute('type', 'password');
        await expect(this.confirmPasswordInput).toHaveAttribute('type', 'password');
        await expect(this.emailInput).toHaveAttribute('type', 'email');
        await expect(this.emailInput).toHaveAttribute('autocomplete', 'email');
    }
}

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
