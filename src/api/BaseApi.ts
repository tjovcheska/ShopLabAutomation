import { APIRequestContext, APIResponse, expect } from "@playwright/test";
import type { z } from 'zod';

export class BaseApi {
    constructor(readonly request: APIRequestContext) {}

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
}