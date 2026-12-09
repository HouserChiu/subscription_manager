export type Currency = "USD" | "CNY" | "HKD";
export type BillingCycle = "monthly" | "yearly";

export type Env = {
  DB: D1Database;
  // Shared aitrd.xyz accounts (owned by the aitrd-home Worker).
  ACCOUNTS: D1Database;
};

export type User = {
  id: string;
  email: string;
};

export type Subscription = {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  paidAt: string;
  paymentMethod: string;
};

export type Settings = {
  baseCurrency: Currency;
  rates: Record<Currency, number>;
};
