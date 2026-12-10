// One place for the URLs the tests talk to. Override with BASE_URL=... to
// point the whole suite (UI and API) at another ShopLab.
const BASE_URL = (process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

export const env = {
    BASE_URL,
    /** The REST API root, without a trailing slash: `${API_URL}/auth/login`. */
    API_URL: `${BASE_URL}/api/v1`,
};
