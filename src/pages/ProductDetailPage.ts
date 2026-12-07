import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { SizeGuidePage } from "./SizeGuidePage";

export class ProductDetailPage extends BasePage {
    readonly sizeGuideLink: Locator;

    constructor(page: Page) {
        super(page);

        this.sizeGuideLink = this.page.getByRole('link', { name: 'Size guide' });
    }

    async open(slug: string): Promise<void> {
        await this.goto(`/products/${slug}`);
    }

    async openSizeGuide(): Promise<SizeGuidePage> {
        const newTabPromise = this.page.context().waitForEvent('page');
        await this.sizeGuideLink.click();
        return new SizeGuidePage(await newTabPromise);
    }

    async expectOpenTabs(count: number): Promise<void> {
        await expect.poll(() => this.page.context().pages().length, { message: 'open tabs'}).toBe(count);
    }

    async expectLoaded(slug: string): Promise<void> {
        await expect(this.page).toHaveURL(`/products/${slug}`);
    }
}