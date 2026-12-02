import { Locator, Page } from "@playwright/test";

export class Header {

    readonly searchBox: Locator;
    readonly searchButton: Locator;

    constructor(page: Page) {
        this.searchBox = page.getByRole('combobox', { name: 'Search Products' });
        this.searchButton = page.getByRole('search').getByRole('button', { name: 'Search'});
        
    }

    async search(term: string): Promise<void> {
        await this.searchBox.fill(term);
        await this.searchButton.click();
    }
}