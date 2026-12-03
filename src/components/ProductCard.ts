import { Locator, Page } from "@playwright/test";

export class ProductCard {

    readonly addToCardButton: Locator;

    constructor(readonly root: Locator) {
        this.addToCardButton = root.getByRole('button', { name: 'Add to cart'});
    }
}