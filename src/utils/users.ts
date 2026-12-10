// Seeded accounts (ShopLab's seed DB). Read-only: tests that change data
// register their own user (the newCustomer fixture or registerNewCustomer()).
export const users = {
    alice: { email: 'alice@shoplab.test', password: 'Password123!', name: 'Alice Anderson'},
    bob: { email: 'bob@shoplab.test', password: 'Password123!', name: 'Bob Brown'},
    admin: { email: 'admin@shoplab.test', password: 'Admin123!', name: 'Admin User'},
}
