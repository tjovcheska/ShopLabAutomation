import { expect, type Locator, type Page, type Response } from "@playwright/test";
import { BasePage } from "./BasePage";

// The 403 page ShopLab renders when a logged-in user opens a page they may not see.
export class AccessDeniedPage extends BasePage {
    readonly heading: Locator;

    constructor(page: Page) {
        super(page);

        this.heading = page.getByRole('heading', { level: 1, name: 'Access denied' });
    }

    /** `response` is the navigation that should have been refused. */
    async expectShown(response: Response | null): Promise<void> {
        expect(response?.status(), 'status of the refused page').toBe(403);
        await expect(this.heading).toBeVisible();
    }
}
