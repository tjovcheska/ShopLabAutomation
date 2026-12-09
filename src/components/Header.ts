import { expect, Locator, Page } from "@playwright/test";
import { execArgv } from "node:process";

export class Header {

    readonly searchBox: Locator;
    readonly searchButton: Locator;
    readonly categoryMenu: Locator;
    readonly productsMenuLink: Locator;
    readonly cartLink: Locator;
    readonly cartCount: Locator;

    constructor(page: Page) {
        this.searchBox = page.getByRole('combobox', { name: 'Search Products' });
        this.searchButton = page.getByRole('search').getByRole('button', { name: 'Search'});
        this.categoryMenu = page.getByRole('list', { name: 'Product categories'});
        this.productsMenuLink = page.getByRole('link', { name: /^Products/});
        // The accessible name carries the count ("Cart, 2 items"), so match any count.
        this.cartLink = page.getByRole('banner').getByRole('link', { name: /^Cart, \d+ items?$/ });
        this.cartCount = this.cartLink.getByTestId('cart-count');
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

    async expectCartCount(count: number): Promise<void> {
        await expect(this.cartCount).toHaveText(String(count));
        await expect(this.cartLink).toHaveAccessibleName(`Cart, ${count} item${count === 1 ? '' : 's'}`);
    }

}