import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { count } from "node:console";

export class SearchResultsPage extends BasePage {
    readonly heading: Locator;
    readonly results: Locator;

    constructor(page: Page) {
        super(page);

        this.heading = page.getByRole('heading', { level: 1, name: 'Search results'});
        this.results = page.getByRole('region', { name: 'Search results'}).getByRole('article');

    }

    async expectLoadedFor(term: string): Promise<void> {
        await expect(this.page).toHaveURL(`search?q=${encodeURIComponent(term)}`);
        await expect(this.heading).toBeVisible();
    }

    async expectResultCards(count: number): Promise<void> {
        await expect(this.results).toHaveCount(count);

    }

    async expectResultsWithText(text: string, count: number): Promise<void> {
        await expect(this.resultsWithText(text)).toHaveCount(count);
    }

    async expectResultNamed(name: string, count: number): Promise<void> {
        await expect(this.resultNamed(name)).toHaveCount(count);
    }

    async expectResultsWithTextButNot(text: string, notText: string, count: number):Promise<void> {
        await expect(this.resultsWithTextButNot(text, notText)).toHaveCount(count);
    }

    resultsWithText(text: string): Locator {
        return this.results.filter({ hasText: text})
    }

    resultNamed(name: string): Locator {
        return this.results.filter({
            has: this.page.getByRole('heading', { name, exact: true})
        });
    }

    resultsWithTextButNot(text: string, notText: string): Locator {
        return this.results.filter({ hasText: text }).filter({ hasNotText: notText})
    }
}