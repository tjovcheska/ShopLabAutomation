import { type APIResponse, expect } from "@playwright/test";
import { BaseApi } from "./BaseApi";
import { type OrderList, OrderListSchema } from "./schemas";
import { authMessages, SESSION_COOKIE } from "../data/auth";

/** How to authenticate: a bearer token, the session cookie, or nothing (the context's own cookies, if any). */
export type ApiAuth = { bearer?: string, cookie?: string };

export class OrdersApi extends BaseApi {

    /** GET /orders. `bearer` is sent verbatim, so `'garbage'` gives "Bearer garbage". */
    async list({ bearer, cookie }: ApiAuth = {}): Promise<APIResponse> {
        const headers: Record<string, string> = {};
        if (bearer !== undefined) headers.Authorization = `Bearer ${bearer}`;
        if (cookie !== undefined) headers.Cookie = `${SESSION_COOKIE}=${cookie}`;
        return this.request.get(this.path('orders'), { headers });
    }

    /** 200, and the list contains these order numbers (others may exist too). */
    async expectOrdersInclude(response: APIResponse, numbers: string[]): Promise<OrderList> {
        const body = await this.expectJson(response, 200, OrderListSchema);
        expect(body.orders.map((order) => order.number)).toEqual(expect.arrayContaining(numbers));
        return body;
    }

    async expectAuthenticationRequired(response: APIResponse): Promise<void> {
        await this.expectUnauthorized(response, authMessages.authenticationRequired);
    }

    async expectInvalidToken(response: APIResponse): Promise<void> {
        await this.expectUnauthorized(response, authMessages.invalidBearerToken);
    }
}
