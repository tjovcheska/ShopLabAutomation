import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class SizeGuidePage extends BasePage {
    readonly productName: Locator;

    constructor(page: Page) {
        super(page);

        this.productName = page.getByText(/^For/);
    }

    async expectFor(slug: string, productName: string): Promise<void> {
        await expect(this.page).toHaveURL(`/size-guide?product=${slug}`);
        await expect(this.productName).toHaveText(`For ${productName}`);
    }

    async close(): Promise<void> {
        await this.page.close();
    }

}