import { expect, type Locator, type Page, type Response } from "@playwright/test";
import { BasePage } from "./BasePage";

// /admin: admins see the dashboard; customers get the 403 page (AccessDeniedPage).
export class AdminPage extends BasePage {
    readonly heading: Locator;
    readonly usersStat: Locator;

    constructor(page: Page) {
        super(page);

        this.heading = page.getByRole('heading', { level: 1, name: 'Admin dashboard' });
        this.usersStat = page.getByText('Users', { exact: true });
    }

    /** Returns the response so the caller can check the status (200 or 403). */
    async open(): Promise<Response | null> {
        return this.goto('/admin');
    }

    async expectLoaded(response: Response | null): Promise<void> {
        expect(response?.status(), 'GET /admin status').toBe(200);
        await expect(this.page).toHaveURL('/admin');
        await expect(this.heading).toBeVisible();
        await expect(this.usersStat).toBeVisible();
    }
}
