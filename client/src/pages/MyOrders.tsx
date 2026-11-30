import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { apiRequest } from "../lib/api";
import { fmt } from "../components/wireframe-helpers";
import { MicroLabel, Wire } from "../components/wireframe-primitives";
import RequestReturnModal from "../components/RequestReturnModal";

type ReturnStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "item_picked_up"
  | "refunded";

type OrderItem = {
  productId?: string;
  name?: string;
  qty?: number;
  price?: number;
  image?: string;
};

type ReturnRequestData = {
  id: string;
  orderId?: string;
  status: ReturnStatus;
  reason: string;
  comments?: string;
  images?: string[];
  refundAmount: number;
  refundMethod?: string;
  adminNote?: string;
  createdAt: string;
  order?: {
    id: string;
    items: OrderItem[];
    total: number;
    status: string;
    createdAt: string;
  } | null;
};

type Order = {
  id: string;
  total: number;
  status: string;
  paymentMethod?: string;
  isPaid?: boolean | null;
  createdAt: string;
  items: OrderItem[];
  statusHistory?: { status: string; at: string }[];
  returnRequests?: ReturnRequestData[];
};

type Tab = "orders" | "cancelled" | "returns";

// Delivered orders can be returned within this many days.
const RETURN_WINDOW_DAYS = 7;

// A return in one of these states blocks a second request for the same order.
const OPEN_RETURN_STATUSES: ReturnStatus[] = [
  "pending",
  "approved",
  "item_picked_up",
];

const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  pending: "Pending review",
  approved: "Approved",
  item_picked_up: "Item picked up",
  refunded: "Refunded",
  rejected: "Rejected",
};

const RETURN_STATUS_STYLES: Record<ReturnStatus, string> = {
  pending: "border-amber-600 bg-amber-100 text-amber-800",
  approved: "border-blue-600 bg-blue-100 text-blue-800",
  item_picked_up: "border-purple-600 bg-purple-100 text-purple-800",
  refunded: "border-emerald-600 bg-emerald-100 text-emerald-800",
  rejected: "border-red-600 bg-red-100 text-red-800",
};

const REFUND_METHOD_LABELS: Record<string, string> = {
  wallet: "Store wallet",
  bank: "Bank account",
  original_payment: "Original payment method",
};

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

const itemLabel = (item: OrderItem) => item.name || "Item";

function deliveredAt(order: Order) {
  return (
    order.statusHistory?.find((entry) => entry.status === "Delivered")?.at ??
    null
  );
}

function openReturn(order: Order) {
  return (order.returnRequests ?? []).find((request) =>
    OPEN_RETURN_STATUSES.includes(request.status),
  );
}

function returnWindow(order: Order) {
  const delivered = deliveredAt(order);
  if (!delivered) return { expired: false, daysLeft: null as number | null };

  const daysSince =
    (Date.now() - new Date(delivered).getTime()) / (24 * 60 * 60 * 1000);
  const daysLeft = Math.ceil(RETURN_WINDOW_DAYS - daysSince);

  return { expired: daysLeft <= 0, daysLeft: Math.max(daysLeft, 0) };
}
function shortId(id: string) {
  return id.slice(-8).toUpperCase();
}

function refundMethodLabel(method?: string) {
  if (!method) return "Not specified";
  return REFUND_METHOD_LABELS[method] ?? method.replaceAll("_", " ");
}

export default function MyOrders({ embedded = false }: { embedded?: boolean }) {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [returns, setReturns] = useState<ReturnRequestData[] | null>(null);
  const [loading, setLoading] = useState(() => Boolean(token));
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [checkingPaymentId, setCheckingPaymentId] = useState("");
  const [paymentCheckError, setPaymentCheckError] = useState<{
    orderId: string;
    message: string;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedOrderForReturn, setSelectedOrderForReturn] =
    useState<Order | null>(null);

  const requestedTab = searchParams.get("tab");

  const setActiveTab = useCallback(
    (tab: Tab) => {
      setSearchParams(tab === "orders" ? {} : { tab }, {
        replace: true,
      });
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    // Returns are fetched separately for the extra detail (comments, refund
    // method, admin note). If that call fails, the return details embedded on
    // each order are still shown so the tab never comes up empty by surprise.
    // Loading and error state are only touched from the async callbacks below
    // (or from refresh()), never synchronously in this effect body.
    Promise.all([
      apiRequest("/orders/my-orders", { token }),
      apiRequest("/returns/my-returns", { token }).catch(() => null),
    ])
      .then(([ordersData, returnsData]) => {
        if (cancelled) return;
        setOrders((ordersData as Order[]) ?? []);
        setReturns((returnsData as ReturnRequestData[] | null) ?? null);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load your orders",
        );
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  // Refetches after a return is submitted. Resetting loading/error here (an
  // event callback) keeps the fetch effect free of synchronous setState calls.
  const refresh = useCallback(() => {
    setError("");
    setLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  const returnRecords = useMemo<ReturnRequestData[]>(() => {
    if (returns) return returns;

    return orders.flatMap((order) =>
      (order.returnRequests ?? []).map((request) => ({
        ...request,
        orderId: order.id,
        order: {
          id: order.id,
          items: order.items,
          total: order.total,
          status: order.status,
          createdAt: order.createdAt,
        },
      })),
    );
  }, [orders, returns]);

  const activeTab: Tab =
    requestedTab === "returns" && returnRecords.length > 0
      ? "returns"
      : requestedTab === "cancelled"
        ? "cancelled"
        : "orders";

  const activeOrders = orders.filter(
    (order) => !order.status.toLowerCase().includes("cancel"),
  );
  const cancelledOrders = orders.filter((order) =>
    order.status.toLowerCase().includes("cancel"),
  );
  const orderTabs: Tab[] =
    returnRecords.length > 0
      ? ["orders", "cancelled", "returns"]
      : ["orders", "cancelled"];

  async function copyOrderId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(""), 2000);
    } catch {
      setError(
        "Could not copy the order ID. You can select and copy it manually.",
      );
    }
  }

  async function checkOrderPayment(order: Order) {
    setCheckingPaymentId(order.id);
    setPaymentCheckError(null);
    try {
      const result = (await apiRequest(
        `/orders/${encodeURIComponent(order.id)}/verify-payment`,
        {
          method: "PATCH",
          token: token ?? undefined,
          body: { reference: order.id },
        },
      )) as { isPaid?: boolean };

      if (!result.isPaid) {
        throw new Error("Payment is not confirmed yet. You can check again later.");
      }

      setOrders((current) =>
        current.map((item) =>
          item.id === order.id ? { ...item, isPaid: true } : item,
        ),
      );
    } catch (err) {
      setPaymentCheckError({
        orderId: order.id,
        message:
          err instanceof Error
            ? err.message
            : "Could not check the payment. Please try again.",
      });
    } finally {
      setCheckingPaymentId("");
    }
  }

  if (!token) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border border-brand-border bg-brand-surface p-8 text-center shadow-card">
          <h1 className="text-xl font-black text-brand-charcoal">Returns &amp; Orders</h1>
          <p className="mt-3 text-sm text-neutral-600">
            Sign in to view your orders, track deliveries and manage returns.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex rounded-control bg-brand-evergreen px-5 py-3 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-brand-evergreen-strong"
          >
            Sign In
          </Link>
        </div>
      </main>
    );
  }

  const Container = embedded ? "section" : "main";

  return (
    <Container className={embedded ? "space-y-5" : "mx-auto max-w-5xl px-4 py-10 md:px-8"}>
      {!embedded && <MicroLabel>Account / Purchases</MicroLabel>}
      <div className="border-b border-brand-border pb-4">
        <h1 className={`${embedded ? "text-xl" : "mt-2 text-3xl"} font-bold text-neutral-950`}>
          {embedded ? "Orders" : "Returns & Orders"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600">
          View your order status and delivery updates.
        </p>
      </div>

      <div
        className="flex overflow-x-auto border-b border-brand-border"
        role="tablist"
        aria-label="Order categories"
      >
        {orderTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            role="tab"
            id={`order-tab-${tab}`}
            aria-controls="order-category-panel"
            aria-selected={activeTab === tab}
            className={`shrink-0 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-wide transition-colors sm:px-5 ${
              activeTab === tab
                ? "border-brand-evergreen text-brand-evergreen"
                : "border-transparent text-neutral-500 hover:text-neutral-900"
            }`}
          >
            {tab === "orders"
              ? `Ongoing / Delivered (${activeOrders.length})`
              : tab === "cancelled"
                ? `Cancelled (${cancelledOrders.length})`
                : `Returns (${returnRecords.length})`}
          </button>
        ))}
      </div>

      {error && (
        <p className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      <div
        id="order-category-panel"
        role="tabpanel"
        aria-labelledby={`order-tab-${activeTab}`}
      >
        {loading ? (
          <div className="mt-6 space-y-4">
            {[0, 1].map((index) => (
              <Wire key={index} h="h-36" label="Loading" />
            ))}
          </div>
        ) : activeTab === "orders" ? (
          <OrdersPanel
            orders={activeOrders}
            copiedId={copiedId}
            onCopy={(id) => void copyOrderId(id)}
            onRequestReturn={setSelectedOrderForReturn}
            onVerifyPayment={(order) => void checkOrderPayment(order)}
            checkingPaymentId={checkingPaymentId}
            paymentCheckError={paymentCheckError}
            emptyMessage="No ongoing or delivered orders yet."
            showShopLink
          />
        ) : activeTab === "cancelled" ? (
          <OrdersPanel
            orders={cancelledOrders}
            copiedId={copiedId}
            onCopy={(id) => void copyOrderId(id)}
            onRequestReturn={setSelectedOrderForReturn}
            emptyMessage="You have no cancelled orders."
          />
        ) : (
          <ReturnsPanel
            records={returnRecords}
            onViewOrders={() => setActiveTab("orders")}
          />
        )}
      </div>

      {selectedOrderForReturn && (
        <RequestReturnModal
          order={selectedOrderForReturn}
          token={token}
          onClose={() => setSelectedOrderForReturn(null)}
          onSuccess={() => {
            setSelectedOrderForReturn(null);
            setActiveTab("returns");
            refresh();
          }}
        />
      )}
    </Container>
  );
}

function OrdersPanel({
  orders,
  copiedId,
  onCopy,
  onRequestReturn,
  onVerifyPayment,
  checkingPaymentId,
  paymentCheckError,
  emptyMessage,
  showShopLink = false,
}: {
  orders: Order[];
  copiedId: string;
  onCopy: (id: string) => void;
  onRequestReturn: (order: Order) => void;
  onVerifyPayment?: (order: Order) => void;
  checkingPaymentId?: string;
  paymentCheckError?: { orderId: string; message: string } | null;
  emptyMessage: string;
  showShopLink?: boolean;
}) {
  if (orders.length === 0) {
    return (
      <section className="rounded-2xl border border-brand-border bg-brand-cream/50 px-5 py-12 text-center">
        <p className="font-semibold text-neutral-900">{emptyMessage}</p>
        {showShopLink && (
          <Link
            to="/"
            className="mt-4 inline-flex rounded-control bg-brand-evergreen px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-evergreen-strong"
          >
            Start shopping
          </Link>
        )}
      </section>
    );
  }

  return (
    <section className="mt-6 space-y-4">
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          copied={copiedId === order.id}
          onCopy={() => onCopy(order.id)}
          onRequestReturn={() => onRequestReturn(order)}
          onVerifyPayment={
            onVerifyPayment ? () => onVerifyPayment(order) : undefined
          }
          checkingPayment={checkingPaymentId === order.id}
          paymentCheckError={
            paymentCheckError?.orderId === order.id
              ? paymentCheckError.message
              : undefined
          }
        />
      ))}
    </section>
  );
}

function OrderCard({
  order,
  copied,
  onCopy,
  onRequestReturn,
  onVerifyPayment,
  checkingPayment,
  paymentCheckError,
}: {
  order: Order;
  copied: boolean;
  onCopy: () => void;
  onRequestReturn: () => void;
  onVerifyPayment?: () => void;
  checkingPayment: boolean;
  paymentCheckError?: string;
}) {
  const activeReturn = openReturn(order);
  const windowState = returnWindow(order);
  const delivered = deliveredAt(order);
  const canReturn =
    order.status === "Delivered" && !activeReturn && !windowState.expired;

  return (
    <article className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-sm sm:p-5">
      <OrderCardHeader order={order} />
      <OrderItemList order={order} />
      <OrderCardActions
        orderId={order.id}
        copied={copied}
        canReturn={canReturn}
        daysLeft={windowState.daysLeft}
        onCopy={onCopy}
        onRequestReturn={onRequestReturn}
        onVerifyPayment={
          order.paymentMethod === "Card (Paystack)" && !order.isPaid
            ? onVerifyPayment
            : undefined
        }
        checkingPayment={checkingPayment}
      />
      {order.paymentMethod === "Card (Paystack)" && !order.isPaid && (
        <p className="mt-3 text-xs text-neutral-600" role="status">
          Payment pending. If you already paid, check its status here.
        </p>
      )}
      {paymentCheckError && (
        <p className="mt-2 text-xs text-red-700" role="alert">
          {paymentCheckError}
        </p>
      )}
      <OrderReturnNote
        status={order.status}
        activeReturn={activeReturn}
        expired={windowState.expired}
        delivered={delivered}
      />
    </article>
  );
}

function OrderCardHeader({ order }: { order: Order }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <MicroLabel>Order #{shortId(order.id)}</MicroLabel>
        <p className="mt-1 break-all font-mono text-xs text-neutral-600">
          {order.id}
        </p>
        <p className="mt-2 text-sm text-neutral-600">
          Placed {formatDateTime(order.createdAt)}
        </p>
      </div>
      <div className="text-right">
        <p className="text-lg font-black">{fmt(order.total)}</p>
        <span className="mt-1 inline-block rounded-full border border-brand-border bg-brand-cream px-2.5 py-1 text-[10px] font-bold uppercase text-brand-charcoal">
          {order.status}
        </span>
      </div>
    </div>
  );
}

function OrderItemList({ order }: { order: Order }) {
  return (
    <ul className="mt-4 divide-y divide-brand-border border-y border-brand-border">
      {order.items.map((item, index) => (
        <li
          key={`${order.id}-${item.productId ?? index}`}
          className="flex items-center justify-between gap-3 py-2 text-sm"
        >
          <span>
            {itemLabel(item)} × {item.qty ?? 1}
          </span>
          {typeof item.price === "number" && (
            <span className="font-bold">{fmt(item.price * (item.qty ?? 1))}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function OrderCardActions({
  orderId,
  copied,
  canReturn,
  daysLeft,
  onCopy,
  onRequestReturn,
  onVerifyPayment,
  checkingPayment,
}: {
  orderId: string;
  copied: boolean;
  canReturn: boolean;
  daysLeft: number | null;
  onCopy: () => void;
  onRequestReturn: () => void;
  onVerifyPayment?: () => void;
  checkingPayment: boolean;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Link
        to={`/track/${encodeURIComponent(orderId)}`}
        className="rounded-control bg-brand-evergreen px-3 py-2 text-xs font-bold uppercase text-white transition-colors hover:bg-brand-evergreen-strong"
      >
        Track
      </Link>
      <button
        type="button"
        onClick={onCopy}
        className="rounded-control border border-brand-border px-3 py-2 text-xs font-bold uppercase text-neutral-700 transition-colors hover:bg-brand-cream"
      >
        {copied ? "Copied" : "Copy ID"}
      </button>
      {onVerifyPayment && (
        <button
          type="button"
          onClick={onVerifyPayment}
          disabled={checkingPayment}
          className="rounded-control border border-brand-border px-3 py-2 text-xs font-bold uppercase text-neutral-700 transition-colors hover:bg-brand-cream disabled:opacity-50"
        >
          {checkingPayment ? "Checking payment…" : "Check payment"}
        </button>
      )}
      {canReturn && (
        <button
          type="button"
          onClick={onRequestReturn}
          className="rounded-control bg-brand-evergreen px-3 py-2 text-xs font-bold uppercase text-white transition-colors hover:bg-brand-evergreen-strong"
        >
          Request return{daysLeft !== null ? ` · ${daysLeft}d left` : ""}
        </button>
      )}
    </div>
  );
}

function OrderReturnNote({
  status,
  activeReturn,
  expired,
  delivered,
}: {
  status: string;
  activeReturn?: ReturnRequestData;
  expired: boolean;
  delivered: string | null;
}) {
  if (activeReturn) {
    return (
      <p className="mt-3 text-xs text-neutral-600">
        Return in progress: {RETURN_STATUS_LABELS[activeReturn.status]}
      </p>
    );
  }

  if (status === "Delivered" && expired) {
    return (
      <p className="mt-3 text-xs text-neutral-500">
        Return window closed
        {delivered ? ` on ${formatDateTime(delivered)}` : ""}.
      </p>
    );
  }

  if (status !== "Delivered") {
    return (
      <p className="mt-3 text-xs text-neutral-500">
        Returns open after the order is delivered.
      </p>
    );
  }

  return null;
}

function ReturnsPanel({
  records,
  onViewOrders,
}: {
  records: ReturnRequestData[];
  onViewOrders: () => void;
}) {
  if (records.length === 0) {
    return (
      <section className="mt-6 rounded-2xl border border-brand-border bg-brand-cream/50 p-8 text-center">
        <p className="font-bold uppercase text-brand-charcoal">No return requests</p>
        <p className="mt-2 text-sm text-neutral-600">
          Delivered orders can be returned within {RETURN_WINDOW_DAYS} days.
        </p>
        <button
          type="button"
          onClick={onViewOrders}
          className="mt-4 rounded-control bg-brand-evergreen px-5 py-3 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-brand-evergreen-strong"
        >
          View orders
        </button>
      </section>
    );
  }

  return (
    <section className="mt-6 space-y-4">
      {records.map((request) => (
        <ReturnCard key={request.id} request={request} />
      ))}
    </section>
  );
}

function ReturnCard({ request }: { request: ReturnRequestData }) {
  const relatedOrder = request.order;
  const items = relatedOrder?.items ?? [];

  return (
    <article className="rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <MicroLabel>Return #{shortId(request.id)}</MicroLabel>
          <p className="mt-1 text-sm font-bold">{request.reason}</p>
          <p className="mt-1 text-xs text-neutral-600">
            Submitted {formatDateTime(request.createdAt)}
          </p>
        </div>
        <span
          className={`border px-2 py-1 text-[10px] font-bold uppercase ${RETURN_STATUS_STYLES[request.status]}`}
        >
          {RETURN_STATUS_LABELS[request.status]}
        </span>
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
            Refund amount
          </dt>
          <dd className="font-black">{fmt(request.refundAmount)}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
            Refund method
          </dt>
          <dd>{refundMethodLabel(request.refundMethod)}</dd>
        </div>
      </dl>

      {relatedOrder && (
        <p className="mt-3 text-xs text-neutral-600">
          Order{" "}
          <Link
            to={`/track/${encodeURIComponent(relatedOrder.id)}`}
            className="break-all font-mono underline"
          >
            {shortId(relatedOrder.id)}
          </Link>{" "}
          · {fmt(relatedOrder.total)}
        </p>
      )}

      {items.length > 0 && (
        <p className="mt-2 text-sm text-neutral-700">
          {items.map((item) => `${itemLabel(item)} × ${item.qty ?? 1}`).join(", ")}
        </p>
      )}

      {request.comments && (
        <p className="mt-3 text-sm text-neutral-600">{request.comments}</p>
      )}

      {request.adminNote && (
        <p className="mt-3 border-l-4 border-brand-evergreen bg-brand-cream/50 px-3 py-2 text-sm">
          <MicroLabel>Note from support</MicroLabel>
          <span className="mt-1 block">{request.adminNote}</span>
        </p>
      )}
    </article>
  );
}

