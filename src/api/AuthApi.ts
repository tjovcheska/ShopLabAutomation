import { APIResponse, expect } from "@playwright/test";
import { BaseApi } from "./BaseApi";
import { email, z } from 'zod';
import { exec } from "node:child_process";
import { error } from "node:console";

const UserSchema = z.object({
    id: z.number().int(),
    email: z.email(),
    name: z.string(),
    role: z.enum(['customer', 'admin'])
})

const AuthResponseSchema = z.object({
    token: z.string(),
    tokenType: z.literal('Bearer'),
    expiresIn: z.number().int().positive(),
    user: UserSchema
})

export class AuthApi extends BaseApi {

    async login({ email, password}): Promise<APIResponse> {
        return this.request.post('http://localhost:3000/api/v1/auth/login', { data: { email, password }})
    }

    async expectLoggedIn(response: APIResponse) {
        const body = await this.expectJson(response, 200, AuthResponseSchema);

        expect(body.tokenType).toBe('Bearer');
        expect(body.expiresIn).toBe(7 * 24 * 60 * 60);
        return body;
    }

    async expectInvalidCredentials(response: APIResponse) {
        await this.expectStatus(response, 401);
        expect(await response.json()).toEqual({
            error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.'}
        });
    }
}