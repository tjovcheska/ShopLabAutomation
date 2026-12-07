// For tests that register through the UI form: every new account needs an
// email nobody has used yet. Users created through the API come from
// UserBuilder / the newUser fixture instead (src/data/builders/).
export function uniqueEmail(prefix = 'user'): string {
  const random = Math.floor(Math.random() * 1_000_000);
  return `${prefix}-${Date.now()}-${random}@example.test`;
}
