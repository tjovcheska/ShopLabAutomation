import { APIResponse, expect } from "@playwright/test";
import { BaseApi } from "./BaseApi";
import { type AuthResponse, AuthResponseSchema, type User } from "./schemas";
import { authMessages, SESSION_MAX_AGE_SECONDS } from "../data/auth";

export type Credentials = { email?: string, password?: string };

/** The register body. Extra keys (e.g. `role`) are sent as-is, to check the API ignores them. */
export type Registration = { name?: string, email?: string, password?: string, [extra: string]: unknown };

export class AuthApi extends BaseApi {

    // ---- Actions: send the request, return the raw response -----------------

    async login({ email, password }: Credentials): Promise<APIResponse> {
        return this.request.post(this.path('auth/login'), { data: { email, password }});
    }

    async register(user: Registration): Promise<APIResponse> {
        return this.request.post(this.path('auth/register'), { data: user });
    }

    /**
     * Sends `body` exactly as given (e.g. broken JSON) with a JSON content type.
     * A Buffer, because Playwright JSON-encodes a string `data` when the content type is JSON.
     */
    async loginRaw(body: string): Promise<APIResponse> {
        return this.request.post(this.path('auth/login'), { data: Buffer.from(body), headers: { 'content-type': 'application/json' } });
    }

    async registerRaw(body: string): Promise<APIResponse> {
        return this.request.post(this.path('auth/register'), { data: Buffer.from(body), headers: { 'content-type': 'application/json' } });
    }

    // ---- Checks --------------------------------------------------------------

    async expectLoggedIn(response: APIResponse): Promise<AuthResponse> {
        const body = await this.expectJson(response, 200, AuthResponseSchema);

        expect(body.tokenType).toBe('Bearer');
        expect(body.expiresIn).toBe(SESSION_MAX_AGE_SECONDS);
        return body;
    }

    /** 200, and the user matches every key given (e.g. `{ id: 3, role: 'admin' }`). */
    async expectLoggedInAs(response: APIResponse, user: Partial<User>): Promise<AuthResponse> {
        const body = await this.expectLoggedIn(response);
        expect(body.user).toMatchObject(user);
        return body;
    }

    /**
     * 201 with a strict AuthResponse (no extra keys: no password or hash leaks),
     * a 7-day token, and a *customer* whose name is trimmed and email trimmed + lowercased.
     */
    async expectRegistered(response: APIResponse, user: { name: string, email: string }): Promise<AuthResponse> {
        const body = await this.expectJson(response, 201, AuthResponseSchema);

        expect(body.expiresIn).toBe(SESSION_MAX_AGE_SECONDS);
        expect(body.user).toEqual({
            id: expect.any(Number),
            name: user.name.trim(),
            email: user.email.trim().toLowerCase(),
            role: 'customer',
        });
        return body;
    }

    async expectInvalidCredentials(response: APIResponse): Promise<void> {
        await this.expectStatus(response, 401);
        expect(await response.json()).toEqual({
            error: { code: 'INVALID_CREDENTIALS', message: authMessages.invalidCredentials }
        });
    }

    async expectEmailTaken(response: APIResponse): Promise<void> {
        await this.expectStatus(response, 409);
        expect(await response.json()).toEqual({
            error: { code: 'EMAIL_TAKEN', message: authMessages.emailTaken }
        });
    }

    async expectInvalidJson(response: APIResponse): Promise<void> {
        await this.expectStatus(response, 400);
        expect(await response.json()).toEqual({
            error: { code: 'INVALID_JSON', message: 'The request body must be valid JSON.' }
        });
    }

    /**
     * 400 VALIDATION_ERROR listing exactly these fields. A string is the exact
     * message; `undefined` means "this field is listed, any message".
     */
    async expectValidationError(response: APIResponse, fields: Record<string, string | undefined>): Promise<void> {
        const body = await this.expectError(response, 400, 'VALIDATION_ERROR', 'Request validation failed.');
        const expected = Object.fromEntries(
            Object.entries(fields).map(([field, message]) => [field, message ?? expect.any(String)]),
        );
        expect(body.error.details?.fields).toEqual(expected);
    }
}
