
import { useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, LockKeyhole, PackageSearch } from "lucide-react";
import { PageShell } from "../components/wireframe-primitives";
import { useAuth } from "../context/useAuth";

export default function TrackOrderLookup() {
  const [orderId, setOrderId] = useState("");
  const { token } = useAuth();
  const navigate = useNavigate();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanedId = orderId.trim();
    if (!cleanedId) return;

    if (!token) {
      return;
    }

    navigate(`/track/${encodeURIComponent(cleanedId)}`);
  }

  return (
    <PageShell title="Track Your Order" breadcrumb="HELP / TRACK ORDER">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-card border border-brand-border bg-brand-surface shadow-card">
        <div className="flex items-start gap-4 border-b border-brand-border bg-white p-5 sm:p-7">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-cream text-brand-evergreen">
            <PackageSearch aria-hidden="true" className="size-6" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-evergreen">
              Order updates
            </p>
            <h2 className="mt-1 text-xl font-black text-brand-charcoal">
              Find your order
            </h2>
            <p className="mt-2 text-sm leading-6 text-brand-muted">
              Enter the order ID shown on your order confirmation. For
              privacy, tracking is available to the account that placed the
              order.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          {!token && (
            <p className="mb-5 flex items-center gap-2 rounded-xl border border-brand-border bg-brand-cream/70 p-3 text-sm text-brand-charcoal">
              <LockKeyhole
                aria-hidden="true"
                className="size-4 shrink-0 text-brand-evergreen"
              />
              <span>
                Please{" "}
                <Link
                  to="/login"
                  className="font-bold text-brand-evergreen underline underline-offset-2"
                >
                  sign in
                </Link>{" "}
                to track an order.
              </span>
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label
              htmlFor="order-id"
              className="block text-sm font-semibold text-brand-charcoal"
            >
              Order ID
            </label>
            <input
              id="order-id"
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}
              placeholder="Paste your order ID"
              required
              className="min-h-12 w-full rounded-control border border-brand-border bg-white px-4 py-3 text-sm text-brand-charcoal outline-none transition placeholder:text-brand-muted/70 focus:border-brand-evergreen focus:ring-2 focus:ring-brand-evergreen/15"
            />
            <button
              type="submit"
              disabled={!token || !orderId.trim()}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-brand-evergreen px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-evergreen-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-evergreen focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Track order
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </PageShell>
  );
}

