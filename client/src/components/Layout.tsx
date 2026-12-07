import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { MicroLabel } from "./wireframe-primitives";
import { useCart } from "../context/useCart";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { apiRequest } from "../lib/api";
import ChatWidget from "./ChatWidget";
import { CATEGORIES, CATEGORY_NAMES } from "../data/categories";
import SellerWallet from "./SellerWallet";
import TrustedVendorRequest from "./TrustedVendorRequest";
import MobileDrawer from "./MobileDrawer";
import { useSavedItems } from "../context/useSavedItems";
import { Search, ShoppingCart } from "lucide-react";

type SearchSuggestion = {
  id: string;
  name: string;
  category: string;
  price: number;
  image?: string | null;
  images?: string[];
};

export default function Layout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const accountContainerRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuId = "customer-account-menu";
  const [activeNav, setActiveNav] = useState("All");
  const { totalItems } = useCart();
  const { savedCount } = useSavedItems();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [accountOpen, setAccountOpen] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const urlSearchTerm = new URLSearchParams(location.search).get("q") ?? "";
  const [searchState, setSearchState] = useState({
    locationKey: location.key,
    term: urlSearchTerm,
    open: false,
  });
  if (searchState.locationKey !== location.key) {
    setSearchState({ locationKey: location.key, term: urlSearchTerm, open: false });
  }
  const searchTerm = searchState.term;
  const searchOpen = searchState.open;
  const setSearchTerm = (term: string) =>
    setSearchState((current) => ({ ...current, term }));
  const setSearchOpen = (open: boolean) =>
    setSearchState((current) => ({ ...current, open }));
  const [searchResult, setSearchResult] = useState<{
    query: string;
    products: SearchSuggestion[];
    error: boolean;
  }>({ query: "", products: [], error: false });
  const searchQuery = searchTerm.trim();
  const currentSearchResult =
    searchResult.query === searchQuery ? searchResult : null;
  const searchSuggestions = currentSearchResult?.products ?? [];
  const searchSuggestionsError = currentSearchResult?.error ?? false;
  const searchSuggestionsLoading =
    searchOpen && searchQuery.length >= 2 && currentSearchResult === null;
  const returnFocusToMobileMenu = useCallback(
    () => mobileMenuButtonRef.current?.focus(),
    [],
  );

  useEffect(() => {
    if (!searchOpen || searchQuery.length < 2) return;

    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      apiRequest(`/products?q=${encodeURIComponent(searchQuery)}`)
        .then((products: SearchSuggestion[]) => {
          if (cancelled) return;
          setSearchResult({
            query: searchQuery,
            products: products.slice(0, 6),
            error: false,
          });
        })
        .catch(() => {
          if (cancelled) return;
          setSearchResult({ query: searchQuery, products: [], error: true });
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [searchOpen, searchQuery]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = searchTerm.trim();
    setSearchTerm(query);
    setSearchOpen(false);
    setActiveNav("All");
    navigate(query ? `/products?q=${encodeURIComponent(query)}` : "/products");
  };

  const renderSearchSuggestions = (id: string) => {
    if (!searchOpen || searchTerm.trim().length < 2) return null;

    return (
      <div
        id={id}
        className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-brand-border bg-white shadow-xl"
        role="region"
        aria-label="Product suggestions"
      >
        {searchSuggestionsError ? (
          <p className="px-4 py-3 text-sm text-red-700" role="status">
            Suggestions could not load. Press Search to view results.
          </p>
        ) : searchSuggestionsLoading ? (
          <p className="px-4 py-3 text-sm text-brand-muted" role="status">
            Searching products…
          </p>
        ) : searchSuggestions.length > 0 ? (
          <>
            {searchSuggestions.map((product) => (
              <Link
                key={product.id}
                to={`/products/${product.id}`}
                onClick={() => setSearchOpen(false)}
                className="flex items-center gap-3 border-b border-brand-border px-3 py-2.5 last:border-0 hover:bg-brand-cream focus-visible:bg-brand-cream focus-visible:outline-none"
              >
                <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-brand-cream">
                  {product.image || product.images?.[0] ? (
                    <img
                      src={product.image ?? product.images?.[0]}
                      alt=""
                      className="size-full object-contain"
                    />
                  ) : (
                    <Search aria-hidden="true" className="size-4 text-brand-muted" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-brand-charcoal">
                    {product.name}
                  </span>
                  <span className="block truncate text-xs text-brand-muted">
                    {product.category}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-bold text-brand-charcoal">
                  ₦{Number(product.price).toLocaleString("en-NG")}
                </span>
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setActiveNav("All");
                navigate(`/products?q=${encodeURIComponent(searchTerm.trim())}`);
              }}
              className="w-full bg-brand-cream px-4 py-2.5 text-left text-xs font-bold text-brand-evergreen hover:bg-brand-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-evergreen"
            >
              See all results for “{searchTerm.trim()}”
            </button>
          </>
        ) : (
          <p className="px-4 py-3 text-sm text-brand-muted" role="status">
            No matching products. Press Search to see all results.
          </p>
        )}
      </div>
    );
  };

  useEffect(() => {
    if (!accountOpen) return;

    const closeWhenOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !accountContainerRef.current?.contains(event.target)
      ) {
        setAccountOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeWhenOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeWhenOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountOpen]);


  const HELP_LINKS = [
  { label: "Help Centre", to: "/help" },
  { label: "Contact Us", to: "/help#contact" },
  { label: "Track My Order", to: "/track-order" },
  { label: "ICOMSE Return Policy", to: "/help" },
  { label: "FAQs", to: "/help#faqs" },
  { label: "ICOMSE Outlets", to: "#", comingSoon: true },
  { label: "Sell on ICOMSE", to: "/sell" },
];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div
      className="min-h-screen bg-brand-cream text-brand-charcoal"
      style={{ fontFamily: "'Barlow', 'Helvetica Neue', Arial, sans-serif" }}
    >
      <div className="sticky top-0 z-40">
      {/* Announcement Bar */}
      <div className="bg-brand-evergreen px-4 py-2 text-white md:px-0">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between">
          <span className="text-[9px] md:text-[10px] tracking-[0.15em] md:tracking-[0.2em] uppercase font-semibold">
            <span className="text-[#F4C86A]">●</span> Free delivery on orders above ₦50,000
          </span>
        </div>
      </div>

      {/* Header */}
      <header className="border-b border-brand-border bg-brand-surface px-4 py-4 md:px-0 md:py-5">
        {/* Mobile header row — WF-06: ☰ · logo · account · cart */}
        <div className="mx-auto flex max-w-[1120px] items-center gap-3 lg:hidden">
          <button
            ref={mobileMenuButtonRef}
            onClick={() => setMobileMenuOpen(true)}
            className="flex h-9 w-9 flex-col items-center justify-center gap-1 rounded-control border border-brand-border hover:border-brand-evergreen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
          >
            <span className="h-0.5 w-4 bg-brand-charcoal" />
            <span className="h-0.5 w-4 bg-brand-charcoal" />
            <span className="h-0.5 w-4 bg-brand-charcoal" />
          </button>
          <Link
            to="/"
            className="font-black uppercase leading-none"
            style={{ fontSize: 18, letterSpacing: "-0.05em" }}
          >
            ICOMSE
          </Link>
          <span className="flex-1" />
          <Link to={user ? (user.role === "admin" ? "/admin" : "/my-account") : "/login"} className="text-[13px] font-bold hover:text-brand-evergreen">
            {user ? (user.role === "admin" ? "Admin" : "👤 Account") : "👤 Login"}
          </Link>
          {user?.role !== "admin" && (
            <Link
              to="/cart"
              aria-label={`Shopping cart, ${totalItems} ${totalItems === 1 ? "item" : "items"}`}
              className="relative flex h-9 w-9 items-center justify-center hover:text-brand-evergreen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
            >
              <ShoppingCart aria-hidden="true" className="h-5 w-5" />
              {totalItems > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-bold leading-none text-white">
                  {totalItems}
                </span>
              )}
            </Link>
          )}
        </div>

        {/* Desktop row */}
        <div className="mx-auto hidden max-w-[1120px] items-center justify-between gap-4 lg:flex lg:justify-start lg:gap-6">
          <Link to="/" className="shrink-0 flex flex-col">
            <span
              className="font-black uppercase leading-none"
              style={{ fontSize: 24, letterSpacing: "-0.05em" }}
            >
              ICOMSE
            </span>
            <MicroLabel>Commerce for Small &amp; Medium Enterprises</MicroLabel>
          </Link>

          {user?.role !== "admin" && (
            <Link
              to="/sell"
              className="hidden xl:block shrink-0 text-[11px] tracking-[0.15em] uppercase font-semibold text-brand-evergreen hover:text-brand-evergreen-strong"
            >
              🏷 Sell on ICOMSE
            </Link>
          )}

          <span
            title="Coming soon"
            className="hidden shrink-0 text-[11px] tracking-[0.15em] uppercase font-semibold opacity-50 cursor-not-allowed select-none"
          >
            🏪 ICOMSE Outlets
          </span>

          <div className="relative hidden min-w-0 flex-1 lg:block">
            <form
              role="search"
              className="flex overflow-hidden rounded-control border border-brand-border bg-white focus-within:border-brand-evergreen focus-within:ring-2 focus-within:ring-brand-evergreen/10"
              onSubmit={submitSearch}
            >
              <input
                type="search"
                aria-label="Search products"
                aria-controls="desktop-product-suggestions"
                aria-expanded={searchOpen && searchTerm.trim().length >= 2}
                placeholder="Search products and categories…"
                maxLength={120}
                className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-sm outline-none"
                value={searchTerm}
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => setSearchTerm(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSearchOpen(false);
                }}
              />
              <button
                type="submit"
                aria-label="Submit product search"
                className="flex shrink-0 items-center gap-2 bg-brand-evergreen px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.15em] text-white transition-colors hover:bg-brand-evergreen-strong"
              >
                <Search aria-hidden="true" className="size-4" />
                
              </button>
            </form>
            {renderSearchSuggestions("desktop-product-suggestions")}
          </div>

            {/* <div className="relative group hidden xl:block shrink-0">
              <button
                type="button"
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] hover:text-brand-evergreen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
              >
                ▦ Download App ▾
              </button>
              <div className="invisible absolute right-0 top-full z-50 pt-3 opacity-0 transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <div className="w-[250px] rounded-xl border border-brand-border bg-brand-surface p-4 shadow-card">
                  <p className="text-[10px] tracking-[0.2em] uppercase font-bold mb-2">
                    Scan QR to download
                  </p>
                  <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-brand-border text-[10px] uppercase tracking-widest text-brand-muted">
                    QR Code — soon
                  </div>
                  <p className="mt-3 text-[11px] font-bold">▶ Google Play <span className="text-neutral-400 font-medium">(coming soon)</span></p>
                  <p className="mt-1 text-[11px] font-bold">🍎 App Store <span className="text-neutral-400 font-medium">(coming soon)</span></p>
                </div>
              </div>
            </div> */}

  <div className="relative group hidden lg:block shrink-0">
  <button
    type="button"
    className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] hover:text-brand-evergreen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
  >
    ( ? ) Help ▾
  </button>
  <div className="invisible absolute right-0 top-full z-50 pt-3 opacity-0 transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
    <div className="min-w-[250px] rounded-xl border border-brand-border bg-brand-surface py-1 shadow-card">
      {HELP_LINKS.map((link) => (
        <Link
          key={link.to}
          to={link.to}
          className="block border-b border-brand-border px-4 py-2 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
        >
          {link.label}
        </Link>
      ))}
    </div>
  </div>
</div>




          <div className="hidden lg:flex items-center gap-6 shrink-0 whitespace-nowrap">
            {/* Account — opens on hover, same pattern as Help / Download App */}
            <div ref={accountContainerRef} className="relative group/account">
              <button
                ref={accountButtonRef}
                type="button"
                className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] hover:text-brand-evergreen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-evergreen"
                aria-expanded={accountOpen}
                aria-haspopup="true"
                aria-controls={accountMenuId}
                onClick={(e) => {
                  e.stopPropagation();
                  setAccountOpen((o) => !o);
                }}
              >
                👤 {user ? user.name.split(" ")[0] : "Login / Sign Up"} ▾
              </button>
              <div
                className={`absolute right-0 top-full pt-3 z-50 transition-opacity ${
                  accountOpen
                    ? "visible opacity-100"
                    : "invisible opacity-0 group-hover/account:visible group-hover/account:opacity-100"
                }`}
              >
                <div
                  id={accountMenuId}
                  className="max-h-[calc(100vh-6rem)] w-80 max-w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto rounded-xl border border-brand-border bg-brand-surface shadow-card"
                >
                  {user?.role === "admin" ? (
                    <>
                      <div className="border-b border-brand-border px-4 py-3">
                        <p className="text-[12px] font-bold">{user.name}</p>
                        <p className="text-[10px] text-neutral-400">{user.email}</p>
                      </div>
                      <Link
                        to="/admin"
                        onClick={() => setAccountOpen(false)}
                        className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                      >
                        Admin Dashboard
                      </Link>
                      <Link
                        to="/"
                        onClick={() => setAccountOpen(false)}
                        className="block px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                      >
                        View Store
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAccountOpen(false);
                          handleLogout();
                        }}
                        className="block w-full border-t border-black/10 px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wide text-red-600 hover:bg-neutral-50"
                      >
                        Sign Out
                      </button>
                    </>
                  ) : user ? (
                    <>
                      <div className="border-b border-brand-border px-4 py-3">
                        <p className="text-[12px] font-bold">{user.name}</p>
                        <p className="text-[10px] text-neutral-400">
                          {user.email}
                        </p>
                      </div>
                      <div className="border-b border-brand-border py-2">
                        <p className="mb-2 px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">
                          Account
                        </p>
                        <Link
                          to="/my-account"
                          onClick={() => setAccountOpen(false)}
                          className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                        >
                          My Account
                        </Link>
                        <Link
                          to="/my-account/orders"
                          onClick={() => setAccountOpen(false)}
                          className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                        >
                          My Orders
                        </Link>
                        <Link
                          to="/saved-items"
                          onClick={() => setAccountOpen(false)}
                          className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                        >
                          <span className="flex items-center justify-between">
                            Saved Items
                            {savedCount !== null && savedCount > 0 && (
                              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-accent px-1.5 text-[10px] font-bold text-white">
                                {savedCount}
                              </span>
                            )}
                          </span>
                        </Link>
                        <Link
                          to="/track-order"
                          onClick={() => setAccountOpen(false)}
                          className="block px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                        >
                          Track My Order
                        </Link>
                      </div>
                      <SellerWallet />
                      <TrustedVendorRequest />
                      <div className="border-t border-black/10">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAccountOpen(false);
                            handleLogout();
                          }}
                          className="block w-full box-border px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wide text-red-600 hover:bg-neutral-50"
                        >
                          Sign Out
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        onClick={() => setAccountOpen(false)}
                        className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                      >
                        Login / Signup
                      </Link>
                      <Link
                        to="/login"
                        onClick={() => setAccountOpen(false)}
                        className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                      >
                        My Account
                      </Link>
                      <Link
                        to="/my-account/orders"
                        onClick={() => setAccountOpen(false)}
                        className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                      >
                        My Orders
                      </Link>
                      <Link
                        to="/saved-items"
                        onClick={() => setAccountOpen(false)}
                        className="block border-b border-brand-border px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                      >
                        Saved Items
                      </Link>
                      <Link
                        to="/track-order"
                        onClick={() => setAccountOpen(false)}
                        className="block px-4 py-3 text-[11px] font-bold uppercase tracking-wide hover:bg-brand-cream"
                      >
                        Track My Order
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>

            {user?.role !== "admin" && (
              <Link
                to="/cart"
                aria-label={`Shopping cart, ${totalItems} ${totalItems === 1 ? "item" : "items"}`}
                className="relative flex h-9 w-9 shrink-0 items-center justify-center hover:text-brand-evergreen focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
              >
                <ShoppingCart aria-hidden="true" className="h-5 w-5" />
                {totalItems > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E63312] px-1 text-[10px] font-bold leading-none text-white">
                    {totalItems}
                  </span>
                )}
              </Link>
            )}
          </div>

        </div>

        <div className="relative mx-auto mt-3 max-w-[1120px] lg:hidden">
          <form
            role="search"
            className="flex overflow-hidden rounded-control border border-brand-border bg-white focus-within:border-brand-evergreen focus-within:ring-2 focus-within:ring-brand-evergreen/10"
            onSubmit={submitSearch}
          >
            <input
              type="search"
              aria-label="Search products"
              aria-controls="mobile-product-suggestions"
              aria-expanded={searchOpen && searchTerm.trim().length >= 2}
              placeholder="Search products and categories…"
              maxLength={120}
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none"
              value={searchTerm}
              onFocus={() => setSearchOpen(true)}
              onChange={(event) => setSearchTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setSearchOpen(false);
              }}
            />
            <button
              type="submit"
              aria-label="Submit product search"
              className="flex shrink-0 items-center gap-1.5 bg-brand-evergreen px-4 py-2 text-[10px] font-bold uppercase tracking-[0.15em] text-white transition-colors hover:bg-brand-evergreen-strong"
            >
              <Search aria-hidden="true" className="size-4" />
              Search
            </button>
          </form>
          {renderSearchSuggestions("mobile-product-suggestions")}
        </div>

        {/* Old mobile panel removed — replaced by MobileDrawer */}
      </header>

      {/* Category Nav — desktop: mega menu + quick links · mobile: Home + tabs */}
      <nav aria-label="Product categories" className="border-b border-brand-border bg-brand-cream px-4 md:px-0">
        <div
          className="relative mx-auto max-w-[1120px]"
          onMouseLeave={() => setHoveredCategory(null)}
        >
        <div className="flex items-center">
          {/* All Categories mega menu (desktop only) */}
          <div className="relative group/cat-trigger hidden lg:block shrink-0">
            <button
              type="button"
              className="border-r border-brand-border px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.18em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-evergreen"
            >
              ☰ All Categories ▾
            </button>
            <div className="invisible absolute left-0 top-full z-50 opacity-0 group-hover/cat-trigger:visible group-hover/cat-trigger:opacity-100 group-focus-within/cat-trigger:visible group-focus-within/cat-trigger:opacity-100">
              <div className="w-[260px] rounded-xl border border-brand-border bg-brand-surface py-2 shadow-card">
                {CATEGORY_NAMES.map((cat) => (
                  <div
                    key={cat}
                    className="group/cat relative"
                  >
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-[12px] font-semibold hover:bg-brand-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-evergreen"
                    >
                      {cat} <span aria-hidden="true">▸</span>
                    </button>
                    <div className="invisible absolute left-full top-[-8px] z-50 w-[280px] rounded-xl border border-brand-border bg-brand-surface p-4 opacity-0 shadow-card group-hover/cat:visible group-hover/cat:opacity-100 group-focus-within/cat:visible group-focus-within/cat:opacity-100">
                      {CATEGORIES[cat].map((sub) => (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setActiveNav(cat)}
                          className="block w-full py-2 text-left text-[12px] font-medium hover:font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-evergreen"
                        >
                          {sub}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile: Home tab resets the filter */}
          <button
            type="button"
            onClick={() => setActiveNav("All")}
            aria-pressed={activeNav === "All"}
            className={`lg:hidden shrink-0 px-4 py-3 text-[10px] tracking-[0.18em] uppercase font-semibold border-b-2 ${
              activeNav === "All"
                ? "border-brand-evergreen text-brand-evergreen"
                : "border-transparent text-neutral-500"
            }`}
          >
            Home
          </button>

          {/* Quick links — the category filter buttons */}
          <div className="flex items-center overflow-x-auto">
            {CATEGORY_NAMES.map((cat) => (
              <button
                key={cat}
                type="button"
                onMouseEnter={() => setHoveredCategory(cat)}
                onFocus={() => setHoveredCategory(cat)}
                onClick={() => {
                  setActiveNav(cat);
                  setHoveredCategory(null);
                }}
                aria-pressed={activeNav === cat}
                aria-expanded={hoveredCategory === cat}
                aria-controls="category-mega-menu"
                className={`shrink-0 px-4 py-3 text-[10px] tracking-[0.18em] uppercase font-semibold border-b-2 whitespace-nowrap ${
                  activeNav === cat
                    ? "border-brand-evergreen text-brand-evergreen"
                    : "border-transparent text-brand-muted hover:text-brand-charcoal"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        {hoveredCategory && (
          <div
            id="category-mega-menu"
            className="absolute left-0 right-0 top-full z-[60] hidden max-h-[65vh] overflow-y-auto rounded-b-xl border border-brand-border bg-brand-surface p-6 shadow-xl lg:block"
          >
            <div className="mb-5 flex items-center justify-between border-b border-brand-border pb-4">
              <h2 className="text-sm font-bold text-brand-charcoal">
                Browse {hoveredCategory}
              </h2>
              <Link
                to={`/products?category=${encodeURIComponent(hoveredCategory)}`}
                onClick={() => setHoveredCategory(null)}
                className="text-xs font-bold text-brand-evergreen hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
              {CATEGORIES[hoveredCategory].map((subcategory) => (
                <Link
                  key={subcategory}
                  to={`/products?category=${encodeURIComponent(hoveredCategory)}&subcategory=${encodeURIComponent(subcategory)}`}
                  onClick={() => setHoveredCategory(null)}
                  className="rounded-lg px-3 py-3 text-sm font-semibold text-brand-charcoal transition-colors hover:bg-brand-cream hover:text-brand-evergreen focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-evergreen"
                >
                  {subcategory}
                </Link>
              ))}
            </div>
          </div>
        )}
        </div>
      </nav>
      </div>
      <MobileDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        returnFocus={returnFocusToMobileMenu}
        onCategory={setActiveNav}
        onSignOut={handleLogout}
        user={user}
      />

      <Outlet context={{ activeNav, setActiveNav }} />
      {user?.role !== "admin" && <ChatWidget />}
    </div>
  );
}



// ## Phase 2 — Category listing & search page (PLP) — *first new page*

// - New route `/products?category=X&q=Y` + page from `02-category-listing.html`
// - Backend: extend `getProducts` with `q` (name search), `minPrice/maxPrice`, `sort`, `page`
// - Left filter rail (subcategory tree from `CATEGORIES`, price, rating, discount-only), sort bar, grid reusing `ProductCard` + add-to-cart, pagination
// - Point at it: mega menu subs, mobile drawer categories, header search, homepage "See All"/View All buttons, category tiles

// ✅ Validate: every entry path lands correctly; filters + pagination against real data.

// ## Phase 3 — Homepage body → WF-01

// - __3-column hero:__ category sidebar (links to PLP) · banner carousel placeholder (static image slides — no auto-play JS needed yet) · 2 promo tiles
// - Horizontal-scroll __category rows__ ("Top Deals in Phones…") derived from `products` by category
// - Keep your existing Phase 1–4 logic (flash sale, new arrivals, best sellers, tiles)
// - Service/trust strip + footer columns (mostly exists)

// ## Phase 4 — Product page upgrade (03)

// - __Gallery__ from the `images[]` column your schema already has (currently underused)
// - __Buy box:__ delivery info from `deliveryDays`/`deliveryFeeAmount` (already in schema), qty stepper, Add to Cart + Buy Now
// - __Tabs:__ description · specs · __reviews__ (`Review` model exists — surface it)
// - __Related products:__ same-category slice

// ## Phase 5 — Cart & checkout alignment (04/05)

// - Cart: order-summary rail layout + "customers also bought"
// - Checkout: restyle existing flow into the 3-step visual (address → delivery → payment already exist in your logic)

// ## Phase 6 — New account features *(first schema changes)*

// Priority order: __Saved Items__ (Wishlist model + migration + heart buttons sitewide) → __My Account page__ (profile + addresses — `Address` model exists) → __Pending Reviews__ (delivered orders awaiting review) → Help content sections (Return Policy) → Outlets *(discussion first, as agreed)*

// ## Phase 7 — Hi-fi visual pass

// Apply the Phase 0 direction (tokens: one accent color, typography, density) across every page; responsive QA at 2/3/4-col breakpoints; final `tsc`/lint/build sweep.

// ---

// __Dependency note:__ Phases 1→2 are sequential (header search needs the PLP). Phases 3–5 can reorder freely. Phase 6 can be sliced per feature. No schema changes until Phase 6 — everything before it uses existing models.
