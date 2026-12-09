// ShopLab's test cards (see its README). Any future expiry and any CVC work.
export interface TestCard {
  number: string;
  expiry: string;
  cvc: string;
}

export const cards = {
  approved: { number: '4242 4242 4242 4242', expiry: '12/30', cvc: '123' },
  declined: { number: '4000 0000 0000 0002', expiry: '12/30', cvc: '123' },
} satisfies Record<string, TestCard>;
