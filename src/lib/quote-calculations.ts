export type QuoteLineAmountInput = {
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
};

export function calculateQuoteLineTotalHT({ quantity, unitPrice, discountPercent = 0 }: QuoteLineAmountInput): number {
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("La quantité doit être supérieure à zéro.");
  if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error("Le prix unitaire ne peut pas être négatif.");
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) throw new Error("La remise doit être comprise entre 0 et 100 %.");
  return Math.round((quantity * unitPrice * (1 - discountPercent / 100) + Number.EPSILON) * 100) / 100;
}

export function sumQuoteLinesHT(amounts: number[]): number {
  return Math.round((amounts.reduce((sum, amount) => sum + amount, 0) + Number.EPSILON) * 100) / 100;
}
