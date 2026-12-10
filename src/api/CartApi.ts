import { type APIResponse, expect } from "@playwright/test";
import { BaseApi } from "./BaseApi";
import { type Cart, CartSchema } from "./schemas";

export class CartApi extends BaseApi {

    /** GET /cart as the owner of `token` (Authorization: Bearer). */
    async get(token: string): Promise<APIResponse> {
        return this.request.get(this.path('cart'), { headers: { Authorization: `Bearer ${token}` } });
    }

    async expectEmpty(response: APIResponse): Promise<Cart> {
        const body = await this.expectJson(response, 200, CartSchema);
        expect(body).toEqual({ items: [], itemCount: 0, subtotalCents: 0 });
        return body;
    }
}
