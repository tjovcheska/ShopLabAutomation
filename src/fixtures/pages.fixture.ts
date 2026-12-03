import { test as base } from './base.fixture';
import { LoginPage } from "../pages/LoginPage"
import { AccountPage } from '../pages/AccountPage';
import { HomePage } from '../pages/HomePage';
import { ProductsPage } from '../pages/ProductsPage';
import { SearchResultsPage } from '../pages/SearchResultsPage';

type PageObjects = {
    loginPage: LoginPage,
    accountPage: AccountPage,
    homePage: HomePage,
    productsPage: ProductsPage,
    searchResultsPage: SearchResultsPage
}

export const test = base.extend<PageObjects>({
    loginPage: async({ page }, use) => {
        await use(new LoginPage(page))
    },
    accountPage: async({ page }, use) => {
        await use(new AccountPage(page))
    },
    homePage: async({ page }, use) => {
        await use(new HomePage(page))
    },
    productsPage: async({ page }, use) => {
        await use(new ProductsPage(page))
    },
    searchResultsPage: async({ page }, use) => {
        await use(new SearchResultsPage(page))
    },
});
