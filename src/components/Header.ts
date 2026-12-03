import { expect, Locator, Page } from "@playwright/test";
import { execArgv } from "node:process";

export class Header {

    readonly searchBox: Locator;
    readonly searchButton: Locator;
    readonly categoryMenu: Locator;
    readonly productsMenuLink: Locator;

    constructor(page: Page) {
        this.searchBox = page.getByRole('combobox', { name: 'Search Products' });
        this.searchButton = page.getByRole('search').getByRole('button', { name: 'Search'});
        this.categoryMenu = page.getByRole('list', { name: 'Product categories'});
        this.productsMenuLink = page.getByRole('link', { name: /^Products/});
    }

    async search(term: string): Promise<void> {
        await this.searchBox.fill(term);
        await this.searchButton.click();
    }

    async expectCategoryMenuHidden(): Promise<void> {
        await expect(this.categoryMenu).toBeHidden();
    }

    async openCategoryMenu():Promise<void> {
        await this.productsMenuLink.hover();
    }

    async expectCategoryMenuVisible() {
        await expect(this.categoryMenu).toBeVisible();
    }

    async openCategory(name: string): Promise<void> {
        await this.openCategoryMenu();
        await this.categoryLink(name).click();
    }

    categoryLink(name: string): Locator {
        return this.categoryMenu.getByRole('link', { name, exact: true});
    }

}