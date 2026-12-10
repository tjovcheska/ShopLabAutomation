import { expect, Locator, Page } from "@playwright/test";

export class Header {

    readonly searchBox: Locator;
    readonly searchButton: Locator;
    readonly categoryMenu: Locator;
    readonly productsMenuLink: Locator;
    readonly cartLink: Locator;
    readonly cartCount: Locator;
    readonly loginLink: Locator;
    readonly accountLink: Locator;
    readonly logoutButton: Locator;

    constructor(readonly page: Page) {
        const banner = page.getByRole('banner');
        this.searchBox = page.getByRole('combobox', { name: 'Search Products' });
        this.searchButton = page.getByRole('search').getByRole('button', { name: 'Search'});
        this.categoryMenu = page.getByRole('list', { name: 'Product categories'});
        this.productsMenuLink = page.getByRole('link', { name: /^Products/});
        // The accessible name carries the count ("Cart, 2 items"), so match any count.
        this.cartLink = banner.getByRole('link', { name: /^Cart, \d+ items?$/ });
        this.cartCount = this.cartLink.getByTestId('cart-count');
        // "Log in" is also the page heading, form and button on /login: scope to the banner.
        this.loginLink = banner.getByRole('link', { name: 'Log in', exact: true });
        this.accountLink = banner.getByRole('link', { name: 'Account', exact: true });
        this.logoutButton = banner.getByRole('button', { name: 'Log out' });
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

    /** Logs out and waits for the redirect to the home page. */
    async logout(): Promise<void> {
        await this.logoutButton.click();
        await expect(this.loginLink).toBeVisible();
    }

    async expectCartCount(count: number): Promise<void> {
        await expect(this.cartCount).toHaveText(String(count));
        await expect(this.cartLink).toHaveAccessibleName(`Cart, ${count} item${count === 1 ? '' : 's'}`);
    }

    async expectLoggedIn(): Promise<void> {
        await expect(this.accountLink).toBeVisible();
        await expect(this.logoutButton).toBeVisible();
        await expect(this.loginLink).toBeHidden();
    }

    async expectLoggedOut(): Promise<void> {
        await expect(this.loginLink).toBeVisible();
        await expect(this.accountLink).toBeHidden();
        await expect(this.logoutButton).toBeHidden();
    }
}
