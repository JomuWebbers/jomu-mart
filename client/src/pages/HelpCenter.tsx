import {
  ArrowRight,
  ChevronDown,
  CircleHelp,
  CreditCard,
  LifeBuoy,
  MessageCircle,
  RotateCcw,
  Truck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageShell } from "../components/wireframe-primitives";
import { useAuth } from "../context/useAuth";

const RETURN_WINDOW_DAYS = 7;

const FAQs = [
  {
    question: "How do I track an order?",
    answer:
      "Sign in to the account used to place the order, then enter the order ID on our tracking page.",
    link: "/track-order",
    linkLabel: "Track an order",
  },
  {
    question: "When will my order be delivered?",
    answer:
      "You can see the latest order status and available delivery updates on the tracking page.",
    link: "/track-order",
    linkLabel: "View tracking",
  },
  {
    question: "Which payment methods can I use?",
    answer:
      "Available payment methods are shown during checkout. The options may depend on the order.",
  },
  {
    question: "How can I contact support?",
    answer:
      "Customers who are signed in can message the Jomu Mart support team using the support chat.",
    link: "#contact",
    linkLabel: "Contact support",
  },
];

const HELP_TOPICS = [
  {
    id: "delivery",
    label: "Delivery & tracking",
    description: "Follow your order and get the latest delivery updates.",
    icon: Truck,
  },
  {
    id: "payments",
    label: "Payments",
    description: "Learn where to find the payment options for your order.",
    icon: CreditCard,
  },
  {
    id: "return-policy",
    label: "Returns & refunds",
    description: "Review the return window and refund information.",
    icon: RotateCcw,
  },
  {
    id: "contact",
    label: "Contact support",
    description: "Get in touch with the Jomu Mart support team.",
    icon: MessageCircle,
  },
];

export default function HelpCenter() {
  const { user } = useAuth();

  function openSupportChat() {
    window.dispatchEvent(new Event("jomu-mart:open-support-chat"));
  }

  const supportAction =
    user?.role === "admin" ? (
      <Link
        to="/admin/support"
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-white px-5 py-3 text-sm font-bold text-brand-evergreen transition hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-evergreen"
      >
        Open support inbox
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    ) : user ? (
      <button
        type="button"
        onClick={openSupportChat}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-white px-5 py-3 text-sm font-bold text-brand-evergreen transition hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-evergreen"
      >
        Chat with support
        <MessageCircle aria-hidden="true" className="size-4" />
      </button>
    ) : (
      <Link
        to="/login"
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-white px-5 py-3 text-sm font-bold text-brand-evergreen transition hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-evergreen"
      >
        Sign in to contact support
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    );

  return (
    <PageShell title="Help Center" breadcrumb="HELP / SUPPORT">
      <div className="mx-auto max-w-6xl space-y-8">
        <section className="relative isolate overflow-hidden rounded-card bg-brand-evergreen px-6 py-8 text-white shadow-card sm:px-9 sm:py-10 lg:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-20 -z-10 size-72 rounded-full border-[36px] border-white/[0.06]"
          />
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-white/90">
              <LifeBuoy aria-hidden="true" className="size-4" />
              Jomu Mart Support
            </span>
            <h2 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
              How can we help?
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75 sm:text-base">
              Find answers to common questions, get delivery information, or
              reach our support team.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {supportAction}
              <a
                href="#faqs"
                className="inline-flex min-h-11 items-center justify-center rounded-control border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Browse FAQs
              </a>
            </div>
          </div>
        </section>

        <nav
          aria-label="Help topics"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {HELP_TOPICS.map(({ id, label, description, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="group rounded-card border border-brand-border bg-brand-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-evergreen/40 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-evergreen"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-cream text-brand-evergreen">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="mt-4 flex items-center justify-between gap-2 text-sm font-bold text-brand-charcoal">
                {label}
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-brand-evergreen transition-transform group-hover:translate-x-0.5"
                />
              </span>
              <span className="mt-1 block text-xs leading-5 text-brand-muted">
                {description}
              </span>
            </a>
          ))}
        </nav>

        <section
          id="faqs"
          className="scroll-mt-72 rounded-card border border-brand-border bg-brand-surface p-5 shadow-sm sm:p-8"
        >
          <div className="mb-5 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-cream text-brand-evergreen">
              <CircleHelp aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-evergreen">
                Quick answers
              </p>
              <h2 className="mt-1 text-xl font-black text-brand-charcoal">
                Frequently asked questions
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            {FAQs.map((item) => (
              <details
                key={item.question}
                className="group rounded-xl border border-brand-border bg-white px-4 transition open:border-brand-evergreen/30 open:bg-brand-cream/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-bold text-brand-charcoal marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-evergreen">
                  {item.question}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 text-brand-evergreen transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="pb-4 pr-8 text-sm leading-6 text-brand-muted">
                  <p>{item.answer}</p>
                  {item.link && (
                    <Link
                      to={item.link}
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-brand-evergreen hover:underline"
                    >
                      {item.linkLabel}
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section
            id="delivery"
            className="scroll-mt-72 rounded-card border border-brand-border bg-brand-surface p-5 shadow-sm sm:p-6"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-cream text-brand-evergreen">
              <Truck aria-hidden="true" className="size-5" />
            </span>
            <h2 className="mt-4 text-lg font-black text-brand-charcoal">
              Delivery &amp; tracking
            </h2>
            <p className="mt-2 text-sm leading-6 text-brand-muted">
              Delivery updates are available from your order tracking page.
              Sign in and use the order ID from your confirmation.
            </p>
            <Link
              to="/track-order"
              className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-brand-evergreen hover:underline"
            >
              Go to order tracking
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </section>

          <section
            id="payments"
            className="scroll-mt-72 rounded-card border border-brand-border bg-brand-surface p-5 shadow-sm sm:p-6"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-cream text-brand-evergreen">
              <CreditCard aria-hidden="true" className="size-5" />
            </span>
            <h2 className="mt-4 text-lg font-black text-brand-charcoal">
              Payments
            </h2>
            <p className="mt-2 text-sm leading-6 text-brand-muted">
              Payment methods available for your purchase are displayed at
              checkout. If you have a payment question, contact support through
              chat.
            </p>
          </section>

          <section
            id="contact"
            className="scroll-mt-72 rounded-card border border-brand-border bg-brand-surface p-5 shadow-sm sm:p-6"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-cream text-brand-evergreen">
              <MessageCircle aria-hidden="true" className="size-5" />
            </span>
            <h2 className="mt-4 text-lg font-black text-brand-charcoal">
              Contact support
            </h2>
            <p className="mt-2 text-sm leading-6 text-brand-muted">
              For help with an order or payment, contact us through the support
              chat.
            </p>
            <div className="mt-4">{supportAction}</div>
          </section>

          <section
            id="return-policy"
            className="scroll-mt-72 rounded-card border border-brand-border bg-brand-surface p-5 shadow-sm sm:p-6"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-cream text-brand-evergreen">
              <RotateCcw aria-hidden="true" className="size-5" />
            </span>
            <h2 className="mt-4 text-lg font-black text-brand-charcoal">
              Returns &amp; refunds
            </h2>
            <p className="mt-2 text-sm leading-6 text-brand-muted">
              You may return most items within {RETURN_WINDOW_DAYS} days of
              delivery for a full refund, provided they are in their original
              condition and packaging. Some items are marked as final sale and
              non-returnable. To start a return, go to your order details and
              select “Return item.”
            </p>
            <ul className="mt-4 space-y-2 border-t border-brand-border pt-4 text-sm leading-5 text-brand-muted">
              <li className="flex gap-2">
                <span aria-hidden="true" className="font-bold text-brand-evergreen">•</span>
                Items must be returned within {RETURN_WINDOW_DAYS} days of
                delivery.
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true" className="font-bold text-brand-evergreen">•</span>
                Refunds are processed to your original payment method within
                5–7 business days.
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true" className="font-bold text-brand-evergreen">•</span>
                Return shipping costs are the customer’s responsibility unless
                the return is due to a defective or incorrect item.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </PageShell>
  );
}
