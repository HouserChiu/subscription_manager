import { Subscription } from "./types";

// Generic examples so a new account starts with a populated dashboard.
// Users can edit or delete them; nothing here belongs to a real person.
export const seedSubscriptions: Subscription[] = [
  {
    id: "netflix",
    name: "Netflix",
    amount: 15.49,
    currency: "USD",
    cycle: "monthly",
    paymentMethod: "Visa",
    paidAt: "2026-04-03",
  },
  {
    id: "spotify",
    name: "Spotify",
    amount: 11.99,
    currency: "USD",
    cycle: "monthly",
    paymentMethod: "PayPal",
    paidAt: "2026-04-12",
  },
  {
    id: "chatgpt-plus",
    name: "ChatGPT Plus",
    amount: 20,
    currency: "USD",
    cycle: "monthly",
    paymentMethod: "Mastercard",
    paidAt: "2026-04-18",
  },
  {
    id: "icloud",
    name: "iCloud+",
    amount: 21,
    currency: "CNY",
    cycle: "monthly",
    paymentMethod: "Apple Pay",
    paidAt: "2026-04-22",
  },
  {
    id: "youtube-premium",
    name: "YouTube Premium",
    amount: 78,
    currency: "HKD",
    cycle: "monthly",
    paymentMethod: "Visa",
    paidAt: "2026-04-27",
  },
  {
    id: "domain",
    name: "Domain renewal",
    amount: 12,
    currency: "USD",
    cycle: "yearly",
    paymentMethod: "Visa",
    paidAt: "2026-03-15",
  },
];
