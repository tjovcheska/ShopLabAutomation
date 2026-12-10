import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class HomePage extends BasePage {
    // Selectors
    readonly results;

    constructor(page: Page) {
        super(page);

        this.results = page.getByRole('region', { name: 'Search results'}).getByRole('article');

    }

    async open(): Promise<void> {
        await this.page.goto('/');
    }

    async expectLoaded(): Promise<void> {
        await expect(this.page).toHaveURL('/');
    }

    async search(term: string): Promise<void> {
        await this.header.search(term);
    }

    async openProduct(name: string): Promise<void> {
        await this.results.getByRole('link', { name, exact: true }).click()
    }
}