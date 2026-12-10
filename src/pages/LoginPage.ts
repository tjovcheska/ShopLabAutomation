import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { authMessages } from "../data/auth";

export class LoginPage extends BasePage {
    // Selectors
    readonly form: Locator;
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly submitButton: Locator;
    readonly errorMessage: Locator;
    readonly continueHint: Locator;
    readonly createAccountLink: Locator;

    /** URLs of requests sent to hosts we watch (see recordRequestsTo). */
    private readonly watchedRequests: string[] = [];

    constructor(page: Page) {
        super(page);

        // "Log in" is the heading, the form, the button and the header link: scope to the form.
        this.form = this.page.getByRole('form', { name: 'Log in' });
        this.emailInput = this.form.getByLabel('Email');
        this.passwordInput = this.form.getByLabel('Password');
        // Test ID: while submitting, the button's name changes to "Logging in…".
        this.submitButton = this.form.getByTestId('login-submit');
        this.errorMessage = this.form.getByRole('alert');
        this.continueHint = this.page.getByText(authMessages.continueHint);
        this.createAccountLink = this.form.getByRole('link', { name: 'Create an account' });
    }

    /** /login, or /login?next=<next> (encoded) when `next` is given. */
    async open(next?: string): Promise<void> {
        await this.goto(next === undefined ? '/login' : `/login?next=${encodeURIComponent(next)}`);
    }

    async login(email: string, password: string): Promise<void> {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.submitButton.click();
    }

    async openCreateAccount(): Promise<void> {
        await this.createAccountLink.click();
    }

    /** Remembers every request sent to `host` from now on. */
    recordRequestsTo(host: string): void {
        this.page.on('request', (request) => {
            if (new URL(request.url()).hostname.endsWith(host)) this.watchedRequests.push(request.url());
        });
    }

    async expectLoginError(message: string): Promise<void> {
        await expect(this.errorMessage).toHaveText(message);
        await expect(this.page).toHaveURL('/login');
    }

    /** A guest sent here from a protected page: /login?next=<encoded path> and the hint. */
    async expectRedirectedHere(next: string): Promise<void> {
        await expect(this.page).toHaveURL(`/login?next=${encodeURIComponent(next)}`);
        await expect(this.continueHint).toBeVisible();
    }

    async expectNoRequestsTo(host: string): Promise<void> {
        expect(this.watchedRequests, `requests to ${host}`).toEqual([]);
    }
}
