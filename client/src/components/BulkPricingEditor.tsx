import { Plus, Trash2 } from "lucide-react";

type BulkPricingInput = { minQuantity: string; unitPrice: string };
type Props = {
  tiers: BulkPricingInput[];
  onChange: (tiers: BulkPricingInput[]) => void;
  basePrice: number;
};

export default function BulkPricingEditor({
  tiers,
  onChange,
  basePrice,
}: Props) {
  const addTier = () => {
    if (tiers.length >= 5) return;
    onChange([...tiers, { minQuantity: "", unitPrice: "" }]);
  };

  const updateTier = (
    index: number,
    key: keyof BulkPricingInput,
    value: string,
  ) => {
    onChange(
      tiers.map((tier, tierIndex) =>
        tierIndex === index ? { ...tier, [key]: value } : tier,
      ),
    );
  };

  return (
    <fieldset className="space-y-3 rounded-xl border border-brand-border bg-brand-cream/40 p-4 md:col-span-2">
      <div>
        <legend className="text-sm font-bold text-brand-charcoal">
          Bulk pricing <span className="font-medium text-brand-muted">(optional)</span>
        </legend>
        <p className="mt-1 text-xs leading-5 text-brand-muted">
          Set a lower per-unit price when buyers order more. Each tier applies
          to every unit in that order.
        </p>
      </div>

      {tiers.map((tier, index) => (
        <div
          key={index}
          className="grid gap-3 rounded-lg border border-brand-border bg-brand-surface p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <label>
            <span className="mb-1 block text-xs font-semibold text-brand-charcoal">
              Minimum quantity
            </span>
            <input
              type="number"
              min="2"
              step="1"
              required
              value={tier.minQuantity}
              onChange={(event) =>
                updateTier(index, "minQuantity", event.target.value)
              }
              className="w-full rounded-control border border-brand-border px-3 py-2.5 text-sm outline-none focus:border-brand-evergreen focus:ring-2 focus:ring-brand-evergreen/15"
              placeholder="e.g. 100"
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-brand-charcoal">
              Unit price (₦)
            </span>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={tier.unitPrice}
              onChange={(event) =>
                updateTier(index, "unitPrice", event.target.value)
              }
              className="w-full rounded-control border border-brand-border px-3 py-2.5 text-sm outline-none focus:border-brand-evergreen focus:ring-2 focus:ring-brand-evergreen/15"
              placeholder={`Below ${basePrice > 0 ? basePrice.toLocaleString("en-NG") : "regular price"}`}
            />
          </label>
          <button
            type="button"
            onClick={() => onChange(tiers.filter((_, i) => i !== index))}
            className="inline-flex min-h-10 items-center justify-center gap-1 rounded-control px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            aria-label={`Remove bulk price tier ${index + 1}`}
          >
            <Trash2 aria-hidden="true" className="size-4" />
            Remove
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={addTier}
        disabled={tiers.length >= 5}
        className="inline-flex min-h-10 items-center gap-2 rounded-control border border-brand-evergreen px-3 py-2 text-xs font-bold text-brand-evergreen transition hover:bg-brand-surface disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Plus aria-hidden="true" className="size-4" />
        Add quantity tier
      </button>
      {tiers.length > 0 && (
        <p className="text-xs text-brand-muted">
          Tier quantities must increase and each unit price must be lower than
          the previous price. Regular price: ₦{basePrice.toLocaleString("en-NG")}.
        </p>
      )}
    </fieldset>
  );
}
