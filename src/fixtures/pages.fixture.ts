import { test as base } from './base.fixture';
import { LoginPage } from "../pages/LoginPage"
import { AccountPage } from '../pages/AccountPage';
import { HomePage } from '../pages/HomePage';
import { ProductsPage } from '../pages/ProductsPage';
import { SearchResultsPage } from '../pages/SearchResultsPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { SizeGuidePage } from '../pages/SizeGuidePage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { CartPage } from '../pages/CartPage';
import { AdminPage } from '../pages/AdminPage';
import { AccessDeniedPage } from '../pages/AccessDeniedPage';
import { OrdersApi } from '../api/OrdersApi';

type PageObjects = {
    loginPage: LoginPage,
    accountPage: AccountPage,
    homePage: HomePage,
    productsPage: ProductsPage,
    searchResultsPage: SearchResultsPage,
    registerPage: RegisterPage,
    productDetailPage: ProductDetailPage,
    sizeGuidePage: SizeGuidePage,
    checkoutPage: CheckoutPage,
    cartPage: CartPage,
    adminPage: AdminPage,
    accessDeniedPage: AccessDeniedPage,
    /** OrdersApi on page.request: it shares the browser's cookies, so it calls the API as the logged-in user. */
    browserOrdersApi: OrdersApi,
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
    registerPage: async({ page }, use) => {
        await use(new RegisterPage(page))
    },
    productDetailPage: async({ page }, use) => {
        await use(new ProductDetailPage(page))
    },
    sizeGuidePage: async({ page }, use) => {
        await use(new SizeGuidePage(page))
    },
    checkoutPage: async({ page }, use) => {
        await use(new CheckoutPage(page))
    },
    cartPage: async({ page }, use) => {
        await use(new CartPage(page))
    },
    adminPage: async({ page }, use) => {
        await use(new AdminPage(page))
    },
    accessDeniedPage: async({ page }, use) => {
        await use(new AccessDeniedPage(page))
    },
    // page.request's baseURL is the app root, so the API paths need the 'api/v1/' prefix.
    browserOrdersApi: async({ page }, use) => {
        await use(new OrdersApi(page.request, 'api/v1/'))
    },
});
