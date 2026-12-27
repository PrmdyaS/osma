export const EXPENSE_CATEGORIES = ["OPEX", "CAPEX"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const CASH_SECTIONS = ["Operating", "Investing", "Financing"] as const;
export type CashSection = (typeof CASH_SECTIONS)[number];

export const CASH_CATEGORIES = [
  "Ingredient purchase",
  "Other income",
  "Other payment",
  "Starting balance",
  "Owner capital",
  "Owner withdrawal",
  "Loan received",
  "Loan repayment",
] as const;
export type CashCategory = (typeof CASH_CATEGORIES)[number];

export const CASH_RULES: Record<
  CashCategory,
  { direction: 1 | -1; section: CashSection }
> = {
  "Ingredient purchase": { direction: -1, section: "Operating" },
  "Other income": { direction: 1, section: "Operating" },
  "Other payment": { direction: -1, section: "Operating" },
  "Starting balance": { direction: 1, section: "Financing" },
  "Owner capital": { direction: 1, section: "Financing" },
  "Owner withdrawal": { direction: -1, section: "Financing" },
  "Loan received": { direction: 1, section: "Financing" },
  "Loan repayment": { direction: -1, section: "Financing" },
};
