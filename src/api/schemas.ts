// Response shapes of the ShopLab REST API, copied from the OpenAPI document
// (GET /api/v1/openapi.json → components.schemas). The expect* helpers parse
// bodies with these, so a changed response fails with a per-field message.
import { z } from 'zod';

// Strict: a public user must never carry extra keys (passwordHash, ...).
export const UserSchema = z.strictObject({
    id: z.number().int(),
    email: z.email(),
    name: z.string(),
    role: z.enum(['customer', 'admin']),
});
export type User = z.infer<typeof UserSchema>;

// POST /auth/register (201) and POST /auth/login (200).
export const AuthResponseSchema = z.strictObject({
    token: z.string(),
    tokenType: z.literal('Bearer'),
    expiresIn: z.number().int().positive(),
    user: UserSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

// Every error: { error: { code, message, details? } }. Validation errors put
// one message per field in details.fields.
export const ErrorSchema = z.object({
    error: z.object({
        code: z.string(),
        message: z.string(),
        details: z.object({
            fields: z.record(z.string(), z.string()).optional(),
        }).optional(),
    }),
});
export type ApiError = z.infer<typeof ErrorSchema>;

// GET /cart
export const CartSchema = z.object({
    items: z.array(z.object({
        id: z.number().int(),
        productId: z.number().int(),
        quantity: z.number().int(),
    })),
    itemCount: z.number().int(),
    subtotalCents: z.number().int(),
});
export type Cart = z.infer<typeof CartSchema>;

// GET /orders (only the fields the tests read)
export const OrderListSchema = z.object({
    orders: z.array(z.object({
        id: z.number().int(),
        number: z.string(),
        status: z.string(),
    })),
});
export type OrderList = z.infer<typeof OrderListSchema>;
