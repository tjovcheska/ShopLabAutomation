import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { ProductCard } from "../components/ProductCard";

export class ProductsPage extends BasePage {
    // Selectors
    readonly name: Locator
    readonly productCards: Locator;
    readonly resultsSummary: Locator;
    readonly allAddToCartButtons: Locator;

    constructor(page: Page) {
        super(page);

        this.name = page.getByRole('heading', { level: 1});
        this.productCards = page.getByTestId('product-grid').getByRole('article');
        this.resultsSummary = page.getByRole('heading', { name: /^Showing /});
        this.allAddToCartButtons = page.getByRole('button', { name: 'Add to cart' });
    }

    async expectLoaded(slug: string, name: string): Promise<void> {
        await expect(this.page).toHaveURL(`/products/${slug}`);
        await expect(this.name).toHaveText(name);
    }

    async open(): Promise<void> {
        await this.goto('/products');
    }

    async expectProductCount(count: number): Promise<void> {
        await expect(this.productCards).toHaveCount(count);
    }

    async expectAddToCartRefusesToGuess(count: number): Promise<void> {
        await expect(this.allAddToCartButtons).toHaveCount(count);
        await expect(this.allAddToCartButtons.click()).rejects.toThrow(/strict mode violation/);
    }

    async expectOneAddToCartButton(productName: string): Promise<void> {
        await expect(this.productCard(productName).addToCardButton).toHaveCount(1);
    }

    async expectFilteredBy(category: string): Promise<void> {
        const slug = category.toLowerCase();
        await expect(this.page).toHaveURL(`products?category=${slug}`);

    }

    productCard(name: string): ProductCard {
        return new ProductCard(this.productCards.filter({ has: this.page.getByRole('heading', { name, exact: true })}));
    }
}