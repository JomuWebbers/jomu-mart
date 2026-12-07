import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import StoreProductCard, {
  type StoreProduct,
} from "../components/StoreProductCard";
import { MicroLabel, PageShell } from "../components/wireframe-primitives";
import { CATEGORIES } from "../data/categories";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useSavedItems } from "../context/useSavedItems";
import { apiRequest } from "../lib/api";
import toast from "react-hot-toast";

type ProductCollections = {
  bestSellingIds: string[];
  trendingIds: string[];
};

const PAGE_SIZE = 40;
const COLLECTION_TITLES: Record<string, string> = {
  "best-selling": "Best Selling Products",
  trending: "Now Trending: Buy Them",
  "same-day": "Same-day Delivery",
  "todays-deals": "Today's Deals - Unbeatable Prices",
  "new-arrivals": "New Arrivals",
};

export default function ProductListing() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token } = useAuth();
  const { addToCart } = useCart();
  const { markSavedItem, savedItemIds } = useSavedItems();
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [collections, setCollections] = useState<ProductCollections | null>(null);
  const [loading, setLoading] = useState(true);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [error, setError] = useState("");
  const [collectionsError, setCollectionsError] = useState("");
  const [retry, setRetry] = useState(0);
  const [retryCollections, setRetryCollections] = useState(0);
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const [priceError, setPriceError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest("/products")
      .then((data: StoreProduct[]) => {
        if (!Array.isArray(data)) {
          throw new Error("The product service returned invalid data.");
        }
        if (!cancelled) setProducts(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load products.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [retry]);

  useEffect(() => {
    let cancelled = false;
    apiRequest("/products/collections")
      .then((data: ProductCollections) => {
        if (!Array.isArray(data.bestSellingIds) || !Array.isArray(data.trendingIds)) {
          throw new Error("The product collections service returned invalid data.");
        }
        if (!cancelled) setCollections(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setCollectionsError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load product collections.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setCollectionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [retryCollections]);

  const collection = searchParams.get("collection") ?? "";
  const category = searchParams.get("category") ?? "";
  const subcategory = searchParams.get("subcategory") ?? "";
  const query = (searchParams.get("q") ?? "").trim().toLocaleLowerCase();
  const searchWords = query.split(/\s+/).filter(Boolean);
  const minPrice = Number(searchParams.get("minPrice") ?? 0);
  const maxPrice = Number(searchParams.get("maxPrice") ?? "");
  const sort = searchParams.get("sort") ?? "relevance";
  const requestedPage = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const collectionIds =
    collection === "best-selling"
      ? collections?.bestSellingIds
      : collection === "trending"
        ? collections?.trendingIds
        : undefined;

  const filteredProducts = useMemo(() => {
    let result = products.filter((product) => {
      if (category && product.category !== category) return false;
      if (subcategory && product.subcategory !== subcategory) return false;
      if (collection === "same-day" && !product.sameDayDeliveryApproved) return false;
      if (
        (collection === "same-day" || collection === "new-arrivals") &&
        (product.stock ?? 0) <= 0
      ) {
        return false;
      }
      if (
        collection === "todays-deals" &&
        !((product.originalPrice ?? 0) > product.price && (product.stock ?? 0) > 0)
      ) {
        return false;
      }
      if (searchWords.length > 0) {
        const searchableFields = [
          product.name,
          product.category,
          product.subcategory ?? "",
          product.description ?? "",
        ];
        if (
          !searchWords.every((word) =>
            searchableFields.some((field) =>
              field.toLocaleLowerCase().includes(word),
            ),
          )
        ) {
          return false;
        }
      }
      if (Number.isFinite(minPrice) && minPrice > 0 && product.price < minPrice) {
        return false;
      }
      if (
        Number.isFinite(maxPrice) &&
        maxPrice > 0 &&
        product.price > maxPrice
      ) {
        return false;
      }
      return true;
    });

    if (collectionIds) {
      const positionById = new Map(
        collectionIds.map((id, index) => [id, index]),
      );
      result = result
        .filter((product) => positionById.has(product.id))
        .sort(
          (a, b) =>
            (positionById.get(a.id) ?? 0) - (positionById.get(b.id) ?? 0),
        );
    } else if (collection === "todays-deals") {
      result.sort(
        (a, b) =>
          ((b.originalPrice ?? 0) - b.price) / (b.originalPrice ?? 1) -
          ((a.originalPrice ?? 0) - a.price) / (a.originalPrice ?? 1),
      );
    } else if (collection === "new-arrivals") {
      result.sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime(),
      );
    }

    if (sort === "newest") {
      result.sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime(),
      );
    } else if (sort === "price-low") {
      result.sort((a, b) => a.price - b.price);
    } else if (sort === "price-high") {
      result.sort((a, b) => b.price - a.price);
    }
    return result;
  }, [
    products,
    category,
    subcategory,
    collection,
    searchWords,
    minPrice,
    maxPrice,
    sort,
    collectionIds,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const visibleProducts = filteredProducts.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  const pageStart = filteredProducts.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(page * PAGE_SIZE, filteredProducts.length);

  const updateParam = (key: string, value: string, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (resetPage && key !== "page") next.delete("page");
    setSearchParams(next);
  };

  const getFilterUrl = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    const queryString = next.toString();
    return queryString ? `/products?${queryString}` : "/products";
  };

  const applyPriceFilter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const min = Number(data.get("minPrice") || 0);
    const max = Number(data.get("maxPrice") || 0);
    if ((min > 0 && max > 0 && min > max) || min < 0 || max < 0) {
      setPriceError("Enter a valid minimum and maximum price.");
      return;
    }
    setPriceError("");
    const next = new URLSearchParams(searchParams);
    if (min > 0) next.set("minPrice", String(min));
    else next.delete("minPrice");
    if (max > 0) next.set("maxPrice", String(max));
    else next.delete("maxPrice");
    next.delete("page");
    setSearchParams(next);
  };

  const handleAddToCart = (product: StoreProduct) => {
    if (user?.id === product.sellerId) {
      toast.error("You can’t purchase a listing you created.");
      return;
    }
    if (product.stock != null && product.stock <= 0) {
      toast.error("This product is out of stock.");
      return;
    }
    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      bulkPricing: product.bulkPricing ?? [],
      image: product.image ?? "",
      sellerId: product.sellerId,
    });
    toast.success(`${product.name} added to cart`);
  };

  const toggleSavedProduct = async (product: StoreProduct) => {
    if (!token) {
      toast.error("Sign in to save items.");
      return;
    }
    if (savingIds.includes(product.id)) return;
    const currentlySaved = savedItemIds?.includes(product.id) ?? false;
    setSavingIds((current) => [...current, product.id]);
    try {
      await apiRequest(`/wishlist/${encodeURIComponent(product.id)}`, {
        method: currentlySaved ? "DELETE" : "POST",
        token,
      });
      markSavedItem(product.id, !currentlySaved);
      toast.success(
        currentlySaved ? "Removed from saved items" : "Added to saved items",
      );
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Could not update saved items.",
      );
    } finally {
      setSavingIds((current) => current.filter((id) => id !== product.id));
    }
  };

  const title =
    COLLECTION_TITLES[collection] ??
    (category ? `${category} Products` : query ? "Search Results" : "All Products");
  const needsSalesData =
    collection === "best-selling" || collection === "trending";
  const salesDataReady = !needsSalesData || collections !== null;

  return (
    <PageShell title={title} breadcrumb="SHOP / PRODUCTS">
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-brand-charcoal">Filters</h2>
            <Link
              to={getFilterUrl("category", "")}
              className="text-xs font-semibold text-brand-evergreen hover:underline"
            >
              Clear all
            </Link>
          </div>
          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-charcoal">
              Browse categories
            </h3>
            <nav className="mt-2 max-h-80 space-y-1 overflow-y-auto" aria-label="Product categories">
              <Link
                to="/products"
                aria-current={!category ? "page" : undefined}
                className={`block rounded-lg px-2.5 py-2 text-sm ${
                  !category
                    ? "bg-brand-cream font-semibold text-brand-evergreen"
                    : "text-neutral-700 hover:bg-brand-cream/70"
                }`}
              >
                All categories
              </Link>
              {Object.keys(CATEGORIES).map((name) => (
                <Link
                  key={name}
                  to={getFilterUrl("category", name)}
                  aria-current={category === name ? "page" : undefined}
                  className={`block rounded-lg px-2.5 py-2 text-sm ${
                    category === name
                      ? "bg-brand-cream font-semibold text-brand-evergreen"
                      : "text-neutral-700 hover:bg-brand-cream/70"
                  }`}
                >
                  {name}
                </Link>
              ))}
            </nav>
          </div>

          <form
            key={`${searchParams.get("minPrice") ?? ""}-${searchParams.get("maxPrice") ?? ""}`}
            onSubmit={applyPriceFilter}
            className="mt-6 border-t border-brand-border pt-5"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-charcoal">
              Price range (₦)
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-xs text-brand-muted">
                Minimum
                <input
                  name="minPrice"
                  type="number"
                  min="0"
                  defaultValue={searchParams.get("minPrice") ?? ""}
                  placeholder="0"
                  className="mt-1 w-full rounded-control border border-brand-border px-2.5 py-2 text-sm text-brand-charcoal focus:border-brand-evergreen focus:outline-none focus:ring-2 focus:ring-brand-evergreen/15"
                />
              </label>
              <label className="text-xs text-brand-muted">
                Maximum
                <input
                  name="maxPrice"
                  type="number"
                  min="0"
                  defaultValue={searchParams.get("maxPrice") ?? ""}
                  placeholder="Any"
                  className="mt-1 w-full rounded-control border border-brand-border px-2.5 py-2 text-sm text-brand-charcoal focus:border-brand-evergreen focus:outline-none focus:ring-2 focus:ring-brand-evergreen/15"
                />
              </label>
            </div>
            {priceError && (
              <p className="mt-2 text-xs text-red-700" role="alert">
                {priceError}
              </p>
            )}
            <button
              type="submit"
              className="mt-3 w-full rounded-control bg-brand-evergreen px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-evergreen-strong"
            >
              Apply price
            </button>
          </form>

          <div className="mt-5 border-t border-brand-border pt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-charcoal">
              Collections
            </h3>
            <div className="mt-2 space-y-1">
              {Object.entries(COLLECTION_TITLES).map(([id, label]) => (
                <Link
                  key={id}
                  to={getFilterUrl("collection", id)}
                  className={`block rounded-lg px-2.5 py-2 text-sm ${
                    collection === id
                      ? "bg-brand-cream font-semibold text-brand-evergreen"
                      : "text-neutral-700 hover:bg-brand-cream/70"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </aside>

        <section className="min-w-0 rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 border-b border-brand-border pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <MicroLabel>
                {category || (collection ? "Featured collection" : "Shop")}
              </MicroLabel>
              <h2 className="mt-1 text-xl font-black tracking-tight text-brand-charcoal">
                {title}
              </h2>
              {!loading && !error && (
                <p className="mt-1 text-xs text-brand-muted" aria-live="polite">
                  {pageStart}–{pageEnd} of {filteredProducts.length} products
                  {query ? ` matching “${searchParams.get("q")?.trim()}”` : ""}
                </p>
              )}
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-brand-muted">
              Sort by
              <select
                value={sort}
                onChange={(event) => updateParam("sort", event.target.value)}
                className="rounded-control border border-brand-border bg-white px-3 py-2.5 text-sm text-brand-charcoal focus:border-brand-evergreen focus:outline-none focus:ring-2 focus:ring-brand-evergreen/15"
              >
                <option value="relevance">Relevance</option>
                <option value="newest">Newest</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
              </select>
            </label>
          </div>

          {collection === "same-day" && (
            <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Showing products approved for same-day delivery. Service is
              available only in eligible delivery areas.
            </p>
          )}

          {loading || (needsSalesData && collectionsLoading) ? (
            <p className="py-16 text-center text-sm text-brand-muted" role="status">
              Loading products…
            </p>
          ) : error || (needsSalesData && collectionsError) ? (
            <div className="py-16 text-center" role="alert">
              <p className="mb-4 text-sm text-red-700">
                {error || collectionsError}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (error) {
                    setLoading(true);
                    setError("");
                    setRetry((current) => current + 1);
                  }
                  if (needsSalesData && collectionsError) {
                    setCollectionsLoading(true);
                    setCollectionsError("");
                    setRetryCollections((current) => current + 1);
                  }
                }}
                className="rounded-control bg-brand-evergreen px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-evergreen-strong"
              >
                Try again
              </button>
            </div>
          ) : !salesDataReady ? (
            <p className="py-16 text-center text-sm text-brand-muted" role="status">
              Loading collection rankings…
            </p>
          ) : visibleProducts.length === 0 ? (
            <div className="py-16 text-center">
              <h3 className="text-lg font-bold text-brand-charcoal">
                No products found
              </h3>
              <p className="mt-2 text-sm text-brand-muted">
                {collection === "same-day"
                  ? "There are no approved same-day delivery products available right now."
                  : needsSalesData
                    ? "No completed orders have qualified products for this collection yet."
                    : "Try changing the category, search, or price filters."}
              </p>
              <Link
                to="/products"
                className="mt-5 inline-flex rounded-control bg-brand-evergreen px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-evergreen-strong"
              >
                Browse all products
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-4">
                {visibleProducts.map((product) => (
                  <StoreProductCard
                    key={product.id}
                    product={product}
                    saved={savedItemIds?.includes(product.id) ?? false}
                    saving={savingIds.includes(product.id)}
                    isOwnListing={Boolean(user && user.id === product.sellerId)}
                    onToggleSaved={(item) => void toggleSavedProduct(item)}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>
              {totalPages > 1 && (
                <nav
                  className="mt-8 flex items-center justify-center gap-3"
                  aria-label="Product pages"
                >
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParam("page", String(page - 1), false)}
                    className="flex size-10 items-center justify-center rounded-full border border-brand-border text-brand-charcoal hover:bg-brand-cream disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <span className="text-sm text-brand-muted">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateParam("page", String(page + 1), false)}
                    className="flex size-10 items-center justify-center rounded-full border border-brand-border text-brand-charcoal hover:bg-brand-cream disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Next page"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </PageShell>
  );
}
