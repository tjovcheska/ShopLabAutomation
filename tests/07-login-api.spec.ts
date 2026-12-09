import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import { test } from "../src/fixtures/base.fixture";
import { users } from "../src/utils/users";

test.describe('POST /auth/login', () => {
    test('successfull api login (200 status code)', async ({ authApi }) => {
        await epic('Authentication');
        await feature('Login API');
        await story('Valid credentials return 200');
        await severity(Severity.CRITICAL);
        await description('Verifies POST /auth/login returns 200 and a logged-in response for valid credentials.');

        const response = await authApi.login(users.alice);
        await authApi.expectLoggedIn(response);
    });

    test('wrong password or unknown email (401 status code)', async ({ authApi }) => {
        await epic('Authentication');
        await feature('Login API');
        await story('Invalid credentials return 401');
        await severity(Severity.CRITICAL);
        await description('Verifies POST /auth/login returns 401 for a wrong password or an unknown email.');

        await test.step('Wrong password', async () => {
            const response = await authApi.login({ email: users.alice.email, password: 'wrong-password'});
            await authApi.expectInvalidCredentials(response);
        });

        await test.step('Wrong password', async () => {
            const response = await authApi.login({ email: 'nobody@example.test', password: users.alice.password });
            await authApi.expectInvalidCredentials(response);
        });
    });
});