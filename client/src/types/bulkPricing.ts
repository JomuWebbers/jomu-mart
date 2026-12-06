export type BulkPriceTier = {
  minQuantity: number;
  unitPrice: number;
};

export function getUnitPrice(
  basePrice: number,
  tiers: BulkPriceTier[] | null | undefined,
  quantity: number,
): number {
  const activeTier = tiers
    ?.filter((tier) => quantity >= tier.minQuantity)
    .sort((a, b) => b.minQuantity - a.minQuantity)[0];
  return activeTier?.unitPrice ?? basePrice;
}

export function validateBulkPricing(
  tiers: Array<{ minQuantity: string | number; unitPrice: string | number }>,
  basePrice: number,
): string | null {
  if (tiers.length > 5) return "Add no more than five bulk price tiers.";

  let previousMinQuantity = 1;
  let previousUnitPrice = basePrice;
  for (const tier of tiers) {
    const minQuantity = Number(tier.minQuantity);
    const unitPrice = Number(tier.unitPrice);
    if (!Number.isInteger(minQuantity) || minQuantity <= previousMinQuantity) {
      return "Bulk tier quantities must be whole numbers in increasing order, starting at 2 or more.";
    }
    if (
      !Number.isFinite(unitPrice) ||
      unitPrice <= 0 ||
      unitPrice >= previousUnitPrice
    ) {
      return "Each bulk unit price must be positive and lower than the previous price.";
    }
    previousMinQuantity = minQuantity;
    previousUnitPrice = unitPrice;
  }
  return null;
}
