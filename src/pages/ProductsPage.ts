import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class ProductsPage extends BasePage {
    // Selectors
    readonly name: Locator
    readonly productCard: Locator;
    readonly resultsSummary: Locator;

    constructor(page: Page) {
        super(page);

        this.name = page.getByRole('heading', { level: 1});
        this.productCard = page.getByTestId('product-grid').getByRole('article');
        this.resultsSummary = page.getByRole('heading', { name: /^Showing /});
    }

    async expectLoaded(slug: string, name: string): Promise<void> {
        await expect(this.page).toHaveURL(`/products/${slug}`);
        await expect(this.name).toHaveText(name);
    }
}