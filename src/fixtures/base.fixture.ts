import { test as base } from '@playwright/test';
import { AuthApi } from '../api/AuthApi';

type APIFixtures = {
    authApi: AuthApi
}

export const test = base.extend<APIFixtures>({
    authApi: async({ playwright }, use) => {
        const context = await playwright.request.newContext({ baseURL: '/api/v1/'});
        await use(new AuthApi(context));
        await context.dispose();
    }
});

