import { APIRequestContext, APIResponse, expect } from "@playwright/test";
import type { z } from 'zod';
import { type ApiError, ErrorSchema } from "./schemas";

export class BaseApi {
    /**
     * `request` normally has baseURL `${env.API_URL}/`, so paths are relative
     * ('auth/login'). Pass a `prefix` for a context with another baseURL, e.g.
     * `page.request` (baseURL = the app root) needs 'api/v1/'.
     */
    constructor(readonly request: APIRequestContext, readonly prefix = '') {}

    protected path(path: string): string {
        return `${this.prefix}${path}`;
    }

    async expectStatus(response: APIResponse, status: number): Promise<void> {
        if (response.status() !== status) {
            const body = await response.text();
            expect(response.status(), `${response.url()} asnwered: ${body}`).toBe(status);
        }
    }

    async expectJson<T extends z.ZodType>(response: APIResponse, status: number, schema: T): Promise<z.infer<T>> {
        await this.expectStatus(response, status);
        expect(response.headers()['content-type']).toContain('application/json');

        const result = schema.safeParse(await response.json());
        if (!result.success) {
        const problems = result.error.issues.map((issue) => `  - ${issue.path.join('.') || '(body)'}: ${issue.message}`);
        throw new Error(`${response.url()} returned a body that does not match the schema:\n${problems.join('\n')}`);
        }
        return result.data;
  }

    /** An error response with this status, code and (optionally) message. */
    async expectError(response: APIResponse, status: number, code: string, message?: string): Promise<ApiError> {
        const body = await this.expectJson(response, status, ErrorSchema);
        expect(body.error.code).toBe(code);
        if (message !== undefined) expect(body.error.message).toBe(message);
        return body;
    }

    /** 401 UNAUTHORIZED: no credentials ("Authentication required...") or a bad bearer token. */
    async expectUnauthorized(response: APIResponse, message?: string): Promise<void> {
        await this.expectError(response, 401, 'UNAUTHORIZED', message);
    }
}
