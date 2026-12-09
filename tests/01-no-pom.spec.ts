import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import { test, expect } from '@playwright/test';

test('successful login', async ({ page }) => {
    await epic('Authentication');
    await feature('Login (no POM)');
    await story('Registered user logs in with valid credentials');
    await severity(Severity.CRITICAL);
    await description('Verifies a registered user can log in and lands on the account page with a welcome message.');

    await page.goto('/login');
    await page.getByLabel('Email').fill('alice@shoplab.test');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL('/account');
    await expect(page.getByText('Welcome back, Alice Anderson!')).toBeVisible();
});

test('login with a wrong password', async ({ page }) => {
    await epic('Authentication');
    await feature('Login (no POM)');
    await story('User enters a wrong password');
    await severity(Severity.CRITICAL);
    await description('Verifies login with a wrong password shows an error and keeps the user on the login page.');

    await page.goto('/login');
    await page.getByLabel('Email').fill('alice@shoplab.test');
    await page.getByLabel('Password').fill('WrongPassword1!');
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page.getByRole('form', { name: 'Log in'}).getByRole('alert')).toHaveText(
        'Invalid email or password.'
    );
    await expect(page).toHaveURL('/login');
});

test('Search opens the product page', async ({ page }) => {
    await epic('Product Catalog');
    await feature('Search (no POM)');
    await story('User searches and opens a product');
    await severity(Severity.NORMAL);
    await description('Verifies searching for a product and opening it navigates to the product detail page.');

    await page.goto('/');
    await page.getByRole('combobox', { name: 'Search Products' }).fill('mug');
    await page.getByRole('search').getByRole('button', { name: 'Search'}).click();
    await page.getByRole('link', { name: 'Ceramic Mug', exact: true }).click();

    await expect(page).toHaveURL('/products/ceramic-mug');
    await expect(page.getByRole('heading', { level: 1})).toHaveText('Ceramic Mug');
});

