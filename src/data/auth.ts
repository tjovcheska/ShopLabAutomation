// Registration and login: every message the app shows, in one place, plus the
// tables behind the data-driven cases. Messages are copied from ShopLab's
// src/lib/validation/auth.ts and src/lib/auth-actions.ts.
import { users } from '../utils/users';

export const SESSION_COOKIE = 'shoplab_session';
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/** A password that passes every rule (8+ characters, with a number). */
export const VALID_PASSWORD = 'Password123';

export const authMessages = {
    // Register (UI and API)
    nameRequired: 'Full name is required.',
    emailRequired: 'Email is required.',
    emailInvalid: 'Enter a valid email address.',
    passwordTooShort: 'Password must be at least 8 characters.',
    passwordNeedsNumber: 'Password must contain at least one number.',
    passwordHint: 'At least 8 characters, including a number.',
    emailTaken: 'An account with this email already exists.',
    // Register (UI only)
    confirmRequired: 'Please confirm your password.',
    passwordsDontMatch: 'Passwords do not match.',
    // Login
    passwordRequired: 'Password is required.',
    loginIncomplete: 'Enter your email and password.',
    invalidCredentials: 'Invalid email or password.',
    continueHint: 'Please log in to continue.',
    // API auth
    authenticationRequired: 'Authentication required. Send the session cookie or an Authorization: Bearer <token> header.',
    invalidBearerToken: 'Invalid or expired bearer token.',
} as const;

export type RegisterField = 'name' | 'email' | 'password' | 'confirmPassword';

/**
 * One invalid field at a time; everything else is valid. `field` is the one
 * that should show `message`. Used by the API (without confirmPassword) and
 * the UI form.
 */
export type InvalidRegistration = {
    title: string,
    field: RegisterField,
    value: string,
    message: string,
};

export const invalidRegistrations: InvalidRegistration[] = [
    { title: 'a blank name', field: 'name', value: '   ', message: authMessages.nameRequired },
    { title: 'an empty email', field: 'email', value: '', message: authMessages.emailRequired },
    { title: 'a malformed email', field: 'email', value: 'not-an-email', message: authMessages.emailInvalid },
    { title: 'a half-typed email', field: 'email', value: 'bad@', message: authMessages.emailInvalid },
    { title: 'a 7-character password', field: 'password', value: 'Passwo1', message: authMessages.passwordTooShort },
    { title: 'a password without a number', field: 'password', value: 'Password', message: authMessages.passwordNeedsNumber },
    { title: 'a confirmation that does not match', field: 'confirmPassword', value: 'Password124', message: authMessages.passwordsDontMatch },
];

/** `next` values that must never send the user off ShopLab; each falls back to /account. */
export const unsafeNextValues = [
    '//evil.example',
    'https://evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
];

/** Login forms refused before any credentials are checked ("Enter your email and password."). */
export const incompleteLogins = [
    { title: 'both fields empty', email: '', password: '' },
    { title: 'an email without a domain', email: 'alice', password: users.alice.password },
    { title: 'an empty password', email: users.alice.email, password: '' },
];
