import { test as base } from './base.fixture';
import { LoginPage } from "../pages/LoginPage"

type PageObjects = {
    loginPage: LoginPage
}

export const test = base.extend<PageObjects>({
    loginPage: async({ page }, use) => {
        await use(new LoginPage(page))
    }
});
