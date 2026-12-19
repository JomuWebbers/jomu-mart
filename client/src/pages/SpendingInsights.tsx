import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/useAuth";
import { apiRequest } from "../lib/api";

type Period = "daily" | "weekly" | "monthly";

type SpendingOrder = {
  id: string;
  total: number;
  createdAt: string;
  refundedAmount: number;
};

type SpendingBucket = {
  key: string;
  label: string;
  start: Date;
  amount: number;
  orderCount: number;
};

const currency = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

function dayStart(date: Date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
}

function weekStart(date: Date) {
  const start = dayStart(date);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function createBuckets(period: Period, now: Date): SpendingBucket[] {
  const current =
    period === "daily"
      ? dayStart(now)
      : period === "weekly"
        ? weekStart(now)
        : monthStart(now);
  const count = period === "daily" ? 7 : period === "weekly" ? 8 : 12;

  return Array.from({ length: count }, (_, index) => {
    const start = new Date(current);
    if (period === "daily") start.setDate(start.getDate() - (count - index - 1));
    if (period === "weekly") start.setDate(start.getDate() - 7 * (count - index - 1));
    if (period === "monthly") start.setMonth(start.getMonth() - (count - index - 1));

    const label =
      period === "daily"
        ? new Intl.DateTimeFormat("en-NG", { weekday: "short" }).format(start)
        : period === "weekly"
          ? new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short" }).format(start)
          : new Intl.DateTimeFormat("en-NG", { month: "short" }).format(start);

    return {
      key: dateKey(start),
      label,
      start,
      amount: 0,
      orderCount: 0,
    };
  });
}

function bucketForDate(date: Date, period: Period) {
  const start =
    period === "daily"
      ? dayStart(date)
      : period === "weekly"
        ? weekStart(date)
        : monthStart(date);
  return dateKey(start);
}

export default function SpendingInsights() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<SpendingOrder[]>([]);
  const [period, setPeriod] = useState<Period>("weekly");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    apiRequest("/orders/my-spending", { token })
      .then((data: SpendingOrder[]) => {
        if (cancelled) return;
        if (!Array.isArray(data)) {
          throw new Error("The spending service returned an invalid response.");
        }
        setOrders(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load spending insights.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  const buckets = useMemo(() => {
    const result = createBuckets(period, new Date());
    const bucketByKey = new Map(result.map((bucket) => [bucket.key, bucket]));

    for (const order of orders) {
      const createdAt = new Date(order.createdAt);
      const bucket = bucketByKey.get(bucketForDate(createdAt, period));
      if (!bucket) continue;

      const netSpend = Math.max(
        0,
        Number(order.total) - Number(order.refundedAmount || 0),
      );
      bucket.amount += netSpend;
      if (netSpend > 0) bucket.orderCount += 1;
    }

    return result;
  }, [orders, period]);

  const totalSpent = buckets.reduce((total, bucket) => total + bucket.amount, 0);
  const orderCount = buckets.reduce((total, bucket) => total + bucket.orderCount, 0);
  const maximum = Math.max(...buckets.map((bucket) => bucket.amount), 0);
  const periodLabels: Record<Period, string> = {
    daily: "Daily · last 7 days",
    weekly: "Weekly · last 8 weeks",
    monthly: "Monthly · last 12 months",
  };
  const periodOptions: Period[] = ["daily", "weekly", "monthly"];
  const retry = () => {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  };

  return (
    <section className="space-y-6" aria-labelledby="spending-title">
      <header>
        <h2 id="spending-title" className="text-xl font-bold text-neutral-950">
          Spending Insights
        </h2>
        <p className="mt-1 text-sm text-neutral-600">
          Track spending from your paid and delivered orders.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" aria-label="Spending period">
        {periodOptions.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setPeriod(option)}
            aria-pressed={period === option}
            className={`rounded-full border px-4 py-2 text-sm font-semibold capitalize transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen ${
              period === option
                ? "border-brand-evergreen bg-brand-evergreen text-white"
                : "border-brand-border bg-white text-neutral-700 hover:bg-brand-cream"
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-5" role="alert">
          <p className="text-sm text-red-800">
            Could not load spending insights: {error}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 rounded-md border border-red-300 px-3 py-2 text-sm font-semibold text-red-800 hover:bg-red-100"
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <p className="py-12 text-center text-sm text-neutral-500" role="status">
          Loading spending insights…
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-brand-border bg-brand-cream/40 p-5">
              <p className="text-sm font-medium text-neutral-600">
                Spent {period === "daily" ? "in the last 7 days" : period === "weekly" ? "in the last 8 weeks" : "in the last 12 months"}
              </p>
              <p className="mt-2 text-2xl font-bold text-neutral-950">
                {currency.format(totalSpent)}
              </p>
            </article>
            <article className="rounded-2xl border border-brand-border bg-brand-cream/40 p-5">
              <p className="text-sm font-medium text-neutral-600">
                Orders counted
              </p>
              <p className="mt-2 text-2xl font-bold text-neutral-950">
                {orderCount}
              </p>
            </article>
          </div>

          <article className="rounded-2xl border border-brand-border bg-white p-5 sm:p-6">
            <div className="mb-6">
              <h3 className="font-bold text-neutral-950">Spending over time</h3>
              <p className="mt-1 text-sm text-neutral-600">{periodLabels[period]}</p>
            </div>

            {maximum === 0 ? (
              <p className="py-12 text-center text-sm text-neutral-500">
                No paid or delivered orders in this period yet.
              </p>
            ) : (
              <div
                role="img"
                aria-label={`${periodLabels[period]} spending bar chart. Total ${currency.format(totalSpent)} across ${orderCount} orders.`}
                className="flex h-64 items-end gap-2 border-b border-brand-border px-1 sm:gap-4"
              >
                {buckets.map((bucket) => {
                  const height = bucket.amount
                    ? Math.max((bucket.amount / maximum) * 100, 3)
                    : 0;
                  return (
                    <div
                      key={bucket.key}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                      title={`${bucket.label}: ${currency.format(bucket.amount)} (${bucket.orderCount} orders)`}
                    >
                      <span className="max-w-full truncate text-[10px] text-neutral-500 sm:text-xs">
                        {bucket.amount > 0 ? currency.format(bucket.amount) : ""}
                      </span>
                      <div className="flex h-[72%] w-full items-end justify-center">
                        <div
                          className="w-full max-w-12 rounded-t-md bg-brand-evergreen transition-[height]"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-neutral-600 sm:text-xs">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-4 text-xs text-neutral-500">
              Totals include paid or delivered orders and subtract completed refunds.
            </p>
          </article>
        </>
      )}
    </section>
  );
}
