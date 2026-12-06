export type BulkPriceTier = {
  minQuantity: number;
  unitPrice: number;
};

type BulkPricingValidation =
  | { valid: true; tiers: BulkPriceTier[] }
  | { valid: false; message: string };

export function validateBulkPricing(
  value: unknown,
  basePrice: number,
): BulkPricingValidation {
  if (value == null) return { valid: true, tiers: [] };
  if (!Array.isArray(value)) {
    return { valid: false, message: "Bulk pricing must be a list of quantity tiers" };
  }
  if (value.length > 5) {
    return { valid: false, message: "Add no more than five bulk price tiers" };
  }

  const tiers: BulkPriceTier[] = [];
  let previousMinQuantity = 1;
  let previousUnitPrice = basePrice;

  for (const tier of value) {
    if (
      typeof tier !== "object" ||
      tier === null ||
      Array.isArray(tier) ||
      !("minQuantity" in tier) ||
      !("unitPrice" in tier)
    ) {
      return { valid: false, message: "Each bulk tier needs a minimum quantity and unit price" };
    }

    const minQuantity = tier.minQuantity;
    const unitPrice = tier.unitPrice;
    if (
      typeof minQuantity !== "number" ||
      !Number.isInteger(minQuantity) ||
      minQuantity <= previousMinQuantity
    ) {
      return {
        valid: false,
        message: "Bulk tier quantities must be whole numbers in increasing order, starting at 2 or more",
      };
    }
    if (
      typeof unitPrice !== "number" ||
      !Number.isFinite(unitPrice) ||
      unitPrice <= 0 ||
      unitPrice >= previousUnitPrice
    ) {
      return {
        valid: false,
        message: "Each bulk unit price must be positive and lower than the previous price",
      };
    }

    tiers.push({ minQuantity, unitPrice });
    previousMinQuantity = minQuantity;
    previousUnitPrice = unitPrice;
  }

  return { valid: true, tiers };
}

export function getBulkUnitPrice(
  basePrice: number,
  tiers: BulkPriceTier[],
  quantity: number,
): number {
  for (let index = tiers.length - 1; index >= 0; index -= 1) {
    const tier = tiers[index];
    if (tier && quantity >= tier.minQuantity) return tier.unitPrice;
  }
  return basePrice;
}
