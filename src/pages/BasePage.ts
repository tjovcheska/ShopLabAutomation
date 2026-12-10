import { expect, Page, Response } from "@playwright/test";
import { Header } from "../components/Header";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "../data/auth";

export class BasePage {
    readonly header: Header;

    constructor(readonly page: Page) {
        this.header = new Header(page);
    }

    /**
     * Opens `path` and waits until React has hydrated the page (clicks before
     * that can do nothing). Returns the main response, e.g. to check a 403.
     */
    async goto(path: string): Promise<Response | null> {
        const response = await this.page.goto(path);
        await this.waitForHydration();
        return response;
    }

    async waitForHydration(): Promise<void> {
        await expect(this.page.locator('html')).toHaveAttribute('data-hydrated', 'true');
    }

    async reload(): Promise<void> {
        await this.page.reload();
        await this.waitForHydration();
    }

    async goBack(): Promise<void> {
        await this.page.goBack();
    }

    // ---- Session cookie -----------------------------------------------------

    /** The current session token (the shoplab_session cookie's value). */
    async sessionToken(): Promise<string> {
        const session = (await this.page.context().cookies()).find((cookie) => cookie.name === SESSION_COOKIE);
        expect(session, `${SESSION_COOKIE} cookie`).toBeDefined();
        return session?.value ?? '';
    }

    async expectNoSession(): Promise<void> {
        await expect.poll(async () => (await this.page.context().cookies()).map((cookie) => cookie.name), {
            message: `no ${SESSION_COOKIE} cookie`,
        }).not.toContain(SESSION_COOKIE);
    }

    /** HttpOnly, SameSite=Lax, path /, about 7 days left, and invisible to page scripts. */
    async expectSecureSessionCookie(): Promise<void> {
        const cookies = await this.page.context().cookies();
        const session = cookies.find((cookie) => cookie.name === SESSION_COOKIE);
        expect(session, `${SESSION_COOKIE} cookie`).toBeDefined();
        expect(session).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });

        const expectedExpiry = Date.now() / 1000 + SESSION_MAX_AGE_SECONDS;
        expect(Math.abs((session?.expires ?? 0) - expectedExpiry), 'seconds away from a 7-day expiry').toBeLessThan(5 * 60);

        expect(await this.page.evaluate(() => document.cookie)).not.toContain(SESSION_COOKIE);
    }
}
