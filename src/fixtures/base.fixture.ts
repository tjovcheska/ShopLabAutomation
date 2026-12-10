import { test as base } from '@playwright/test';
import { AuthApi } from '../api/AuthApi';
import { CartApi } from '../api/CartApi';
import { OrdersApi } from '../api/OrdersApi';
import { VALID_PASSWORD } from '../data/auth';
import { env } from '../utils/env';
import { uniqueEmail } from '../utils/unique';

/** A customer registered through the API for this test only. */
export type NewCustomer = {
    name: string,
    email: string,
    password: string,
    token: string,
};

type APIFixtures = {
    authApi: AuthApi,
    cartApi: CartApi,
    ordersApi: OrdersApi,
    newCustomer: NewCustomer,
}

export const test = base.extend<APIFixtures>({
    // Each API object gets its own context; the trailing slash lets paths stay relative ('auth/login').
    authApi: async({ playwright }, use) => {
        const context = await playwright.request.newContext({ baseURL: `${env.API_URL}/` });
        await use(new AuthApi(context));
        await context.dispose();
    },
    cartApi: async({ playwright }, use) => {
        const context = await playwright.request.newContext({ baseURL: `${env.API_URL}/` });
        await use(new CartApi(context));
        await context.dispose();
    },
    ordersApi: async({ playwright }, use) => {
        const context = await playwright.request.newContext({ baseURL: `${env.API_URL}/` });
        await use(new OrdersApi(context));
        await context.dispose();
    },
    // Public POST /auth/register: works without ShopLab's test hooks. The
    // user is never deleted (there is no public endpoint for that).
    newCustomer: async({ authApi }, use) => {
        const customer = { name: 'New Customer', email: uniqueEmail('customer'), password: VALID_PASSWORD };
        const body = await authApi.expectRegistered(await authApi.register(customer), customer);
        await use({ ...customer, token: body.token });
    },
});
