import { test } from '../src/fixtures/pages.fixture';

test('successful login', async ({ loginPage }) => {
    await loginPage.open();
    await page.getByLabel('Email').fill('alice@shoplab.test');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL('/account');
    await expect(page.getByText('Welcome back, Alice Anderson!')).toBeVisible();
});
