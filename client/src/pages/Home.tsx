import { useRef, useState, useEffect } from "react";
import { apiRequest } from "../lib/api";
import { MicroLabel } from "../components/wireframe-primitives";
import {
  Link,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router-dom";
import { fmt } from "../components/wireframe-helpers";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Flame,
  House,
  Package,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  TrendingDown,
  type LucideIcon,
} from "lucide-react";
import StoreProductCard, {
  type StoreProduct,
} from "../components/StoreProductCard";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useSavedItems } from "../context/useSavedItems";
import toast from "react-hot-toast";

type ProductCollections = {
  bestSellingIds: string[];
  trendingIds: string[];
};

const FOOTER_COLS = [
  {
    heading: "Shop",
    links: [
      "All Products",
      "Flash Deals",
      "New Arrivals",
      "Best Sellers",
      "Brand Store",
    ],
  },
  {
    heading: "Account",
    links: [
      "Sign In",
      "Register",
      "My Orders",
      "Wishlist",
      "Returns & Refunds",
    ],
  },
  {
    heading: "Sell",
    links: [
      "Start Selling",
      "Seller Hub",
      "Seller Protection",
      "Seller Policies",
      "Advertise",
    ],
  },
  {
    heading: "Help",
    links: [
      "Contact Support",
      "FAQs",
      "Delivery Info",
      "Payment Options",
      "Track Order",
    ],
  },
];

const FOOTER_LINK_DESTINATIONS: Record<string, string> = {
  "All Products": "/products",
  "Flash Deals": "/products?collection=todays-deals",
  "New Arrivals": "/products?collection=new-arrivals",
  "Best Sellers": "/products?collection=best-selling",
  "Contact Support": "/help#contact",
  FAQs: "/help#faqs",
  "Delivery Info": "/help#delivery",
  "Payment Options": "/help#payments",
  "Track Order": "/track-order",
  "My Orders": "/my-orders",
  "Sign In": "/login",
  Register: "/register",
};

const HERO_PHRASES = [
  "Great finds for every day.",
  "Something new to love.",
  "Good deals, close to home.",
  "Everything on your list, together.",
];

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "Verified Best Prices": BadgeCheck,
  Groceries: Coffee,
  "Buy More. Save More": ShoppingBag,
  Fashion: Shirt,
  "Flash Sales Reloaded": Flame,
  "Beauty & Personal Care": Sparkles,
  "Home Essentials": House,
  "Limited Stock": Package,
  "Hot Deals": Flame,
  "Bulk Prices Drops": TrendingDown,
};

const HOMEPAGE_CATEGORY_TILES = [
  { label: "Verified Best Prices", collection: "discounted" },
  { label: "Groceries", category: "Food & Beverages" },
  { label: "Buy More. Save More", collection: "all" },
  { label: "Fashion", category: "Fashion" },
  { label: "Flash Sales Reloaded", collection: "discounted" },
  { label: "Beauty & Personal Care", category: "Beauty & Personal Care" },
  { label: "Home Essentials", category: "Home, Furniture & Appliances" },
  { label: "Limited Stock", collection: "limited-stock" },
  { label: "Hot Deals", collection: "discounted" },
  { label: "Bulk Prices Drops", collection: "all" },
] as const;

const CATEGORY_IMAGE_PATHS: Record<
  string,
  string | { type: "video"; src: string }
> = {
  "Verified Best Prices": { type: "video", src: "/asset/verified-best-prices.mp4" },
  Groceries: "/asset/groceries.png",
  "Buy More. Save More": "/asset/buymoregiphy.gif",
  Fashion: "/asset/fashion.png",
  "Flash Sales Reloaded": { type: "video", src: "/asset/FLASHsales.mp4" },
  "Beauty & Personal Care": "/asset/Nivea-Nigeria.png",
  "Home Essentials": "/asset/HOMEessentials.png",
  "Limited Stock": "/asset/LIMITEDstock.png",
  "Hot Deals": "/asset/HOTdeals.png",
  "Bulk Prices Drops": { type: "video", src: "/asset/bulk-prices.mp4" },
};

type SideCampaign = {
  eyebrow: string;
  title: string;
  description: string;
  artwork: string;
  action: string;
  destination: "products" | "deals" | "sell";
  category?: string;
  icon: LucideIcon;
};

const SIDE_CAMPAIGNS: SideCampaign[] = [
  {
    eyebrow: "ICOMSE · Brand Day",
    title: "Tech finds. Smarter buys.",
    description:
      "Explore laptops, phones, and accessories from marketplace sellers.",
    artwork: "TECH",
    action: "Shop electronics",
    destination: "products",
    category: "Electronics",
    icon: Smartphone,
  },
  {
    eyebrow: "Fresh on ICOMSE",
    title: "Meet your next favorite.",
    description:
      "Discover new finds for your home, wardrobe, and everyday life.",
    artwork: "JUST IN",
    action: "See products",
    destination: "products",
    icon: Sparkles,
  },
  {
    eyebrow: "Grow with ICOMSE",
    title: "Your business belongs here.",
    description:
      "Bring your products online and connect with shoppers across Nigeria.",
    artwork: "SELL",
    action: "Start selling",
    destination: "sell",
    icon: House,
  },
  {
    eyebrow: "Made for local business",
    title: "Take your next step.",
    description:
      "Build your presence and grow your business in a marketplace made for you.",
    artwork: "GROW",
    action: "Join as a seller",
    destination: "sell",
    icon: ShoppingBag,
  },
  {
    eyebrow: "Good finds, better prices",
    title: "Deals worth a look.",
    description: "Browse current price drops across products available now.",
    artwork: "DEALS",
    action: "Explore deals",
    destination: "deals",
    icon: Coffee,
  },
];

function getSideCampaigns(): [SideCampaign, SideCampaign] {
  const shuffled = [...SIDE_CAMPAIGNS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }
  return [shuffled[0], shuffled[1]];
}

function SideCampaignBanner({
  campaign,
  onAction,
}: {
  campaign: SideCampaign;
  onAction: (campaign: SideCampaign) => void;
}) {
  const Icon = campaign.icon;

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-black p-3 text-white">
      <p className="relative text-[9px] font-black uppercase leading-4 tracking-[0.12em] text-[#F4C86A]">
        {campaign.eyebrow}
      </p>
      <div className="relative my-5 flex min-h-32 flex-1 items-center justify-center">
        <div className="absolute size-28 rotate-[-12deg] rounded-[2rem] border border-white" />
        <div className="relative flex size-24 rotate-[7deg] flex-col items-center justify-center rounded-[1.75rem] border border-white bg-black text-center">
          <Icon aria-hidden="true" className="mb-1 size-8 text-[#F4C86A]" />
          <span className="text-[11px] font-black uppercase tracking-[0.12em]">
            {campaign.artwork}
          </span>
        </div>
      </div>
      <div className="relative">
        <h2 className="text-lg font-black leading-tight tracking-tight sm:text-xl">
          {campaign.title}
        </h2>
        <p className="mt-2 text-[11px] leading-5 text-white">
          {campaign.description}
        </p>
        <button
          type="button"
          onClick={() => onAction(campaign)}
          className="mt-4 w-full rounded-control bg-[#F4C86A] px-2 py-2.5 text-[10px] font-black leading-4 text-brand-charcoal transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {campaign.action}
        </button>
      </div>
      <p className="relative mt-5 text-[8px] font-bold uppercase tracking-[0.2em] text-white">
        ICOMSE
      </p>
    </div>
  );
}

// ─── Homepage ──────────────────────────────────────────────────────────────

export default function Homepage() {
  const { activeNav, setActiveNav } = useOutletContext<{
    activeNav: string;
    setActiveNav: (category: string) => void;
  }>();
  const { token, user } = useAuth();
  const { addToCart } = useCart();
  const { markSavedItem, savedItemIds } = useSavedItems();
  const navigate = useNavigate();

  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [productCollections, setProductCollections] =
    useState<ProductCollections | null>(null);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [collectionsError, setCollectionsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadProducts, setReloadProducts] = useState(0);
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const [heroPhraseIndex, setHeroPhraseIndex] = useState(0);
  const [activeHomepageTile, setActiveHomepageTile] = useState<string | null>(
    null,
  );
  const [activeCollection, setActiveCollection] = useState<
    "discounted" | "limited-stock" | null
  >(null);
  const [sideCampaigns] = useState(getSideCampaigns);
  const categoryCarouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiRequest("/products")
      .then((data: StoreProduct[]) => setProducts(data))
      .catch((error: unknown) => {
        setLoadError(
          error instanceof Error ? error.message : "Could not load products.",
        );
      })
      .finally(() => setLoading(false));
  }, [reloadProducts]);

  useEffect(() => {
    let cancelled = false;
    apiRequest("/products/collections")
      .then((data: ProductCollections) => {
        if (!Array.isArray(data.bestSellingIds) || !Array.isArray(data.trendingIds)) {
          throw new Error("The product collections service returned invalid data.");
        }
        if (!cancelled) {
          setProductCollections(data);
          setCollectionsError("");
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setCollectionsError(
            error instanceof Error
              ? error.message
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
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const intervalId = window.setInterval(() => {
      setHeroPhraseIndex((index) => (index + 1) % HERO_PHRASES.length);
    }, 4500);

    return () => window.clearInterval(intervalId);
  }, []);

  const [searchParams] = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().toLocaleLowerCase();
  const searchWords = q.split(/\s+/).filter(Boolean);

  const filtered = products.filter(
    (p) =>
      (q !== "" || activeNav === "All" || p.category === activeNav) &&
      (q !== "" ||
        activeCollection === null ||
        (activeCollection === "discounted" &&
          (p.originalPrice ?? 0) > p.price) ||
        (activeCollection === "limited-stock" &&
          p.stock != null &&
          p.stock > 0 &&
          p.stock <= 5)) &&
      searchWords.every((word) =>
        [
          p.name,
          p.category,
          p.subcategory ?? "",
          p.description ?? "",
        ].some((field) => field.toLocaleLowerCase().includes(word)),
      ),
  );

  // what happens when a tile is clicked: filter + jump to the product grid
  const selectCategory = (category: string) => {
    setActiveHomepageTile(null);
    setActiveCollection(null);
    setActiveNav(category);
    scrollTo("product-grid");
  };

  const selectHomepageTile = (
    tile: (typeof HOMEPAGE_CATEGORY_TILES)[number],
  ) => {
    if ("category" in tile) {
      selectCategory(tile.category);
      return;
    }

    setActiveHomepageTile(tile.label);
    setActiveNav("All");
    setActiveCollection(tile.collection === "all" ? null : tile.collection);
    scrollTo("product-grid");
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const retryProducts = () => {
    setLoading(true);
    setLoadError("");
    setReloadProducts((current) => current + 1);
  };

  const handleSideCampaignAction = (campaign: SideCampaign) => {
    if (campaign.destination === "sell") {
      navigate("/sell");
      return;
    }

    if (campaign.destination === "deals") {
      scrollTo("flash-sale");
      return;
    }

    if (campaign.category) {
      setActiveNav(campaign.category);
    }
    scrollTo("product-grid");
  };

  const addProductToCart = (product: StoreProduct) => {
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
      navigate("/login");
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
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not update saved items.",
      );
    } finally {
      setSavingIds((current) => current.filter((id) => id !== product.id));
    }
  };

  const renderProductCard = (product: StoreProduct) => (
    <StoreProductCard
      key={product.id}
      product={product}
      saved={savedItemIds?.includes(product.id) ?? false}
      saving={savingIds.includes(product.id)}
      isOwnListing={Boolean(user && user.id === product.sellerId)}
      onToggleSaved={(savedProduct) => void toggleSavedProduct(savedProduct)}
      onAddToCart={addProductToCart}
    />
  );

  // Deals are based on actual current prices and available stock.
  const discountedProducts = products.filter(
    (product) =>
      (product.originalPrice ?? 0) > product.price && (product.stock ?? 0) > 0,
  );
  const flashDeals = [...discountedProducts]
    .sort(
      (a, b) =>
        ((b.originalPrice ?? 0) - b.price) / (b.originalPrice ?? 1) -
        ((a.originalPrice ?? 0) - a.price) / (a.originalPrice ?? 1),
    )
    .slice(0, 5);

  // New arrivals = newest approved products first (API already sorts createdAt
  // desc), in stock only, max 4
  const newArrivals = products.filter((p) => (p.stock ?? 0) > 0).slice(0, 5);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const bestSellingProducts = (productCollections?.bestSellingIds ?? [])
    .map((id) => productsById.get(id))
    .filter((product): product is StoreProduct => Boolean(product))
    .slice(0, 5);
  const trendingProducts = (productCollections?.trendingIds ?? [])
    .map((id) => productsById.get(id))
    .filter((product): product is StoreProduct => Boolean(product))
    .slice(0, 5);
  const sameDayProducts = products
    .filter(
      (product) =>
        product.sameDayDeliveryApproved && (product.stock ?? 0) > 0,
    )
    .slice(0, 5);
  const heroProducts = products
    .filter(
      (product) =>
        product.image && (product.stock == null || product.stock > 0),
    )
    .slice(0, 3);
  const renderCuratedSection = (
    title: string,
    eyebrow: string,
    collection: string,
    items: StoreProduct[],
    emptyMessage: string,
    sectionLoading: boolean,
    sectionError = "",
  ) => (
    <section className="overflow-hidden rounded-2xl bg-brand-surface px-4 py-8 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <MicroLabel>{eyebrow}</MicroLabel>
            <h2 className="mt-1 text-lg font-black tracking-tight text-brand-charcoal sm:text-xl">
              {title}
            </h2>
          </div>
          <Link
            to={`/products?collection=${collection}`}
            className="shrink-0 rounded-control border border-brand-evergreen px-4 py-2.5 text-xs font-bold text-brand-evergreen transition-colors hover:bg-brand-evergreen hover:text-white"
          >
            View all items
          </Link>
        </div>
        {sectionError ? (
          <p className="py-8 text-center text-sm text-red-700" role="alert">
            {sectionError}
          </p>
        ) : sectionLoading ? (
          <p className="py-8 text-center text-sm text-brand-muted" role="status">
            Loading products…
          </p>
        ) : items.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-5">
            {items.map(renderProductCard)}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-brand-muted">
            {emptyMessage}
          </p>
        )}
      </div>
    </section>
  );

  return (
    <div className="relative min-h-screen bg-black text-brand-charcoal">
      <aside
        aria-label="Featured campaigns"
        className="absolute top-0 z-10 hidden min-[1440px]:block"
        style={{
          left: "max(12px, calc(50vw - 772px))",
          width: "min(200px, calc(50vw - 584px))",
          height: "min(1100px, calc(100vh + 180px))",
        }}
      >
        <SideCampaignBanner
          campaign={sideCampaigns[0]}
          onAction={handleSideCampaignAction}
        />
      </aside>
      <aside
        aria-label="More featured campaigns"
        className="absolute top-0 z-10 hidden min-[1440px]:block"
        style={{
          right: "max(12px, calc(50vw - 772px))",
          width: "min(200px, calc(50vw - 584px))",
          height: "min(1100px, calc(100vh + 180px))",
        }}
      >
        <SideCampaignBanner
          campaign={sideCampaigns[1]}
          onAction={handleSideCampaignAction}
        />
      </aside>
      <main className="mx-auto min-h-screen max-w-[1120px] space-y-4 px-3 pb-4 pt-0 sm:space-y-5 sm:px-4 md:space-y-6 md:px-0 md:pb-6 md:pt-0">
        {/* ── Hero — fixed brand headline with gently rotating support copy ── */}
        <section className="overflow-hidden bg-black px-3 py-3 text-white sm:px-4 md:px-8 md:py-5">
          <div className="mx-auto grid max-w-screen-2xl grid-cols-1 items-stretch gap-3 lg:grid-cols-[minmax(0,1.8fr)_minmax(190px,0.82fr)]">
            <div className="relative flex min-h-[230px] flex-col items-start justify-center overflow-hidden rounded-2xl bg-black px-5 py-6 text-white sm:min-h-[270px] sm:px-8 sm:py-8 lg:col-start-1 lg:row-start-1 lg:min-h-[320px] lg:px-10 lg:py-6">
              <span className="relative inline-flex items-center gap-2 rounded-full border border-white bg-black px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                <span className="size-1.5 rounded-full bg-[#F4B942]" />A
                marketplace made for you
              </span>

              <h1 className="relative mt-5 max-w-xl text-4xl font-black leading-[0.98] tracking-[-0.055em] sm:mt-6 sm:text-5xl lg:max-w-none lg:text-6xl">
                Millions of deals
                <br />
                in one <span className="text-[#F4C86A]">place.</span>
              </h1>

              <div className="relative mt-4 min-h-7 text-base font-semibold text-white sm:mt-5 sm:text-xl">
                <span key={heroPhraseIndex} className="hero-phrase">
                  {HERO_PHRASES[heroPhraseIndex]}
                </span>
              </div>
              <p className="relative mt-2 max-w-md text-sm leading-6 text-white sm:text-base">
                Discover electronics, style, and home essentials from sellers
                across Nigeria.
              </p>

              <div className="relative mt-5 flex w-full flex-col gap-3 min-[370px]:flex-row sm:mt-6 sm:w-auto">
                <button
                  onClick={() => scrollTo("product-grid")}
                  className="rounded-control bg-[#F4C86A] px-4 py-3 text-sm font-bold text-black transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-[370px]:flex-1 sm:px-6"
                >
                  Shop products
                </button>
                <button
                  onClick={() => scrollTo("flash-sale")}
                  className="rounded-control border border-white px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-[370px]:flex-1 sm:px-6"
                >
                  Explore deals
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 lg:row-start-2">
              <div className="relative mx-auto max-w-screen-2xl rounded-xl bg-white px-2 py-3 sm:px-4 sm:py-4">
                <button
                  type="button"
                  aria-label="Scroll categories left"
                  onClick={() =>
                    categoryCarouselRef.current?.scrollBy({
                      left: -240,
                      behavior: "smooth",
                    })
                  }
                  className="absolute left-1 top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-neutral-700 shadow-md hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E63312]"
                >
                  <ChevronLeft aria-hidden="true" className="size-5" />
                </button>
                <nav
                  ref={categoryCarouselRef}
                  aria-label="Shop by category"
                  className="horizontal-scrollbar-hidden flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-10"
                >
                  {HOMEPAGE_CATEGORY_TILES.map((sc) => {
                    const Icon = CATEGORY_ICONS[sc.label] ?? ShoppingBag;
                    const selected =
                      activeHomepageTile === sc.label ||
                      ("category" in sc && activeNav === sc.category);
                    const imageAsset = CATEGORY_IMAGE_PATHS[sc.label] ?? "";
                    const imagePath =
                      typeof imageAsset === "string"
                        ? imageAsset
                        : imageAsset?.type === "video"
                          ? imageAsset.src
                          : "";
                    const isVideoAsset =
                      typeof imageAsset !== "string" &&
                      imageAsset?.type === "video";

                    return (
                      <button
                        key={sc.label}
                        type="button"
                        onClick={() => selectHomepageTile(sc)}
                        aria-pressed={selected}
                        className={`group flex w-32 shrink-0 snap-start flex-col items-center gap-2 rounded-lg p-1 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E63312] sm:w-36 ${
                          selected ? "text-[#E63312]" : "text-neutral-800"
                        }`}
                      >
                        <span className="relative aspect-square w-full overflow-hidden rounded-lg bg-neutral-100">
                          {imagePath ? (
                            isVideoAsset ? (
                              <video
                                src={imagePath}
                                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                                autoPlay
                                muted
                                loop
                                playsInline
                              />
                            ) : (
                              <img
                                src={imagePath}
                                alt=""
                                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            )
                          ) : (
                            <span className="flex size-full items-center justify-center text-neutral-500">
                              <Icon
                                aria-hidden="true"
                                className="size-10 stroke-[1.5]"
                              />
                            </span>
                          )}
                        </span>
                        <span className="min-h-10 text-sm font-medium leading-5 sm:text-base">
                          {sc.label}
                        </span>
                      </button>
                    );
                  })}
                </nav>
                <button
                  type="button"
                  aria-label="Scroll categories right"
                  onClick={() =>
                    categoryCarouselRef.current?.scrollBy({
                      left: 240,
                      behavior: "smooth",
                    })
                  }
                  className="absolute right-1 top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-neutral-700 shadow-md hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E63312]"
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 grid-rows-2 gap-2 sm:gap-3 lg:col-start-2 lg:row-start-1 lg:grid-cols-2 lg:grid-rows-2">
              {heroProducts.length > 0 ? (
                heroProducts.map((product, index) => (
                  <Link
                    key={product.id}
                    to={`/products/${product.id}`}
                    aria-label={`View ${product.name}, ${fmt(product.price)}`}
                    className={`group relative min-h-28 overflow-hidden rounded-2xl shadow-card sm:min-h-36 lg:min-h-0 ${
                      index === 0
                        ? "row-span-2 bg-[#E8C994]"
                        : "bg-brand-surface"
                    }`}
                  >
                    <img
                      src={product.image ?? ""}
                      alt=""
                      loading={index === 0 ? "eager" : "lazy"}
                      className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pb-3 pt-10 text-white sm:px-4 sm:pb-4">
                      <span className="block line-clamp-1 text-[11px] font-semibold sm:text-sm">
                        {product.name}
                      </span>
                      <span className="mt-1 block text-sm font-black">
                        {fmt(product.price)}
                      </span>
                    </span>
                  </Link>
                ))
              ) : (
                <>
                  <div className="relative row-span-2 flex min-h-28 flex-col justify-between overflow-hidden rounded-2xl bg-[#E8C994] p-4 text-brand-charcoal shadow-card sm:min-h-36 sm:p-6">
                    <ShoppingBag
                      aria-hidden="true"
                      className="size-7 stroke-[1.5] sm:size-10"
                    />
                    <div>
                      <span className="text-xs font-bold uppercase tracking-[0.15em]">
                        Find your next favorite
                      </span>
                      <span className="mt-2 block text-2xl font-black leading-tight sm:text-4xl">
                        Good things,
                        <br />
                        all together.
                      </span>
                    </div>
                  </div>
                  <div className="flex min-h-28 flex-col justify-between rounded-2xl bg-[#D9E5D7] p-3 text-brand-evergreen shadow-card sm:min-h-36 sm:p-5">
                    <Smartphone
                      aria-hidden="true"
                      className="size-6 stroke-[1.5] sm:size-8"
                    />
                    <span className="text-xs font-bold sm:text-sm">
                      Tech &amp; gadgets
                    </span>
                  </div>
                  <div className="flex min-h-28 flex-col justify-between rounded-2xl bg-[#F1D9CE] p-3 text-brand-charcoal shadow-card sm:min-h-36 sm:p-5">
                    <House
                      aria-hidden="true"
                      className="size-6 stroke-[1.5] sm:size-8"
                    />
                    <span className="text-xs font-bold sm:text-sm">
                      Home &amp; living
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {renderCuratedSection(
          "Best Selling Products",
          "Most purchased",
          "best-selling",
          bestSellingProducts,
          "Completed orders will surface the best sellers here.",
          collectionsLoading,
          collectionsError,
        )}
        {trendingProducts.length > 0 &&
          renderCuratedSection(
            "Now Trending: Buy Them",
            "Popular in the last 30 days",
            "trending",
            trendingProducts,
            "Products with recent completed orders will appear here.",
            collectionsLoading,
            collectionsError,
          )}
        {sameDayProducts.length > 0 &&
          renderCuratedSection(
            "Same-day Delivery",
            "Admin-approved for eligible service areas",
            "same-day",
            sameDayProducts,
            "No products approved for same-day delivery are available right now.",
            loading,
            loadError,
          )}

        {/* ── Flash Sale — 2 cols mobile, 4 from sm up ─────────────────────── */}
        <section
          id="flash-sale"
          className="overflow-hidden rounded-2xl bg-brand-cream px-4 py-10 md:px-8 md:py-12"
        >
          <div className="mx-auto max-w-[1200px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <MicroLabel>Today’s deals · limited-time prices</MicroLabel>
                <h2
                  className="font-black uppercase leading-none mt-1"
                  style={{ fontSize: 20, letterSpacing: "-0.03em" }}
                >
                  Today&apos;s Deals - Unbeatable Prices
                </h2>
              </div>
              <Link
                to="/products?collection=todays-deals"
                className="self-start rounded-control border border-brand-evergreen px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-brand-evergreen transition-colors hover:bg-brand-evergreen hover:text-white sm:self-auto"
              >
                View all items
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-5">
              {flashDeals.length === 0 ? (
                <p className="col-span-full py-10 text-center text-neutral-500">
                  {loading
                    ? "Loading deals…"
                    : "No discounted products are available right now."}
                </p>
              ) : (
                flashDeals.map(renderProductCard)
              )}
            </div>
          </div>
        </section>

        {/* ── Product listing — 2 cols mobile, 4 from sm up ───────────────── */}

        <section
          id="product-grid"
          className="overflow-hidden rounded-2xl bg-brand-surface px-4 py-10 md:px-8 md:py-12"
        >
          <div className="mx-auto max-w-[1200px]">
            <div className="flex items-baseline justify-between mb-6">
              <div>
                <MicroLabel>
                  {activeCollection === "discounted"
                    ? "Price drops"
                    : activeCollection === "limited-stock"
                      ? "Limited stock"
                      : activeNav === "All"
                        ? "All Categories"
                        : activeNav}
                </MicroLabel>
                <h2
                  className="font-black uppercase mt-1"
                  style={{ fontSize: 18, letterSpacing: "-0.03em" }}
                >
                  {q
                    ? "Search Results"
                    : activeCollection === "discounted"
                      ? "Deals and Discounts"
                      : activeCollection === "limited-stock"
                        ? "Limited Stock Products"
                        : activeNav === "All"
                          ? "Shop Products"
                          : `${activeNav} Products`}
                </h2>
                {!loading && !loadError && (
                  <p className="mt-1 text-xs text-neutral-500">
                    {filtered.length}{" "}
                    {filtered.length === 1 ? "product" : "products"}
                    {q ? ` matching “${searchParams.get("q")?.trim()}”` : ""}
                  </p>
                )}
              </div>
              <Link
                to="/products"
                className="border-b-2 border-brand-evergreen pb-0.5 text-[10px] font-black uppercase tracking-[0.2em] text-brand-evergreen"
              >
                View All
              </Link>
            </div>

            {loading ? (
              <p className="py-10 text-center text-neutral-400">
                Loading products…
              </p>
            ) : loadError ? (
              <div className="py-10 text-center" role="alert">
                <p className="mb-4 text-neutral-600">{loadError}</p>
                <button
                  type="button"
                  onClick={retryProducts}
                  className="rounded-control bg-brand-evergreen px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-evergreen-strong"
                >
                  Try again
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-10 text-center text-neutral-400">
                {q || activeNav !== "All" || activeCollection !== null
                  ? "No products match this selection."
                  : "No products are available yet."}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-5">
                {filtered.map(renderProductCard)}
              </div>
            )}
          </div>
        </section>

        {/* ── Deal callout — based on live product discounts ───────────────── */}
        <section className="overflow-hidden rounded-2xl bg-brand-cream px-4 py-10 md:px-8 md:py-16">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <MicroLabel>Current marketplace deals</MicroLabel>
              <p
                className="font-black uppercase leading-none mt-3"
                style={{
                  fontSize: "clamp(28px, 4vw, 60px)",
                  letterSpacing: "-0.04em",
                }}
              >
                PRICE DROPS
                <br />
                AVAILABLE NOW
              </p>
              <p className="mt-4 text-[14px] font-medium leading-relaxed text-neutral-600">
                {loading
                  ? "Checking current discounts…"
                  : `${discountedProducts.length} in-stock ${
                      discountedProducts.length === 1
                        ? "product has"
                        : "products have"
                    } a reduced price.`}
              </p>
            </div>
            <div className="md:col-span-5">
              <button
                type="button"
                onClick={() => scrollTo("flash-sale")}
                className="w-full rounded-control bg-brand-evergreen py-4 text-[10px] font-black uppercase tracking-[0.25em] text-white transition-colors hover:bg-brand-evergreen-strong"
              >
                Explore current deals
              </button>
            </div>
          </div>
        </section>

        {/* ── New Arrivals — 2 cols mobile, 4 from sm up ───────────────────── */}
        <section className="overflow-hidden rounded-2xl bg-brand-surface px-4 py-10 md:px-8 md:py-12">
          <div className="mx-auto max-w-[1200px]">
            <div className="flex items-baseline justify-between mb-6">
              <h2
                className="font-black uppercase"
                style={{ fontSize: 18, letterSpacing: "-0.03em" }}
              >
                New Arrivals
              </h2>
              <Link
                to="/products?collection=new-arrivals"
                className="border-b-2 border-brand-evergreen pb-0.5 text-[10px] font-black uppercase tracking-[0.2em] text-brand-evergreen"
              >
                View All New
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-5">
              {newArrivals.length === 0 ? (
                <p className="col-span-full py-10 text-center text-neutral-400">
                  {loading
                    ? "Loading new arrivals…"
                    : "No new arrivals yet — check back soon."}
                </p>
              ) : (
                newArrivals.map(renderProductCard)
              )}
            </div>
          </div>
        </section>

        {/* ── Brand Strip — wraps into 4 cols mobile, single row from md up ── */}
        <section className="overflow-hidden rounded-2xl bg-brand-cream px-4 py-8 md:px-8">
          <div className="mx-auto max-w-[1120px]">
            <div className="flex items-center gap-8 mb-5">
              <MicroLabel>Official Brand Stores</MicroLabel>
            </div>
            <div className="flex flex-wrap items-center overflow-hidden rounded-xl border border-brand-border bg-brand-border">
              {[
                "SAMSUNG",
                "APPLE",
                "HP",
                "SONY",
                "NIKE",
                "DYSON",
                "CANON",
                "LG",
              ].map((b) => (
                <div
                  key={b}
                  className="flex h-16 w-1/2 cursor-pointer items-center justify-center border-b border-r border-brand-border bg-brand-surface transition-colors hover:bg-white sm:w-1/4 md:flex-1"
                >
                  <span className="text-[10px] font-black uppercase tracking-[0.15em] text-neutral-400 md:text-[11px] md:tracking-[0.2em]">
                    {b}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer — stacked/columns adapt across breakpoints ────────────── */}
      <footer className="mx-auto mt-4 max-w-[1120px] overflow-hidden rounded-2xl bg-brand-evergreen px-4 pb-8 pt-10 text-white sm:mt-5 md:mt-6 md:px-8 md:pb-8 md:pt-14">
        <div className="max-w-screen-2xl mx-auto">
          {/* Top grid — 2 cols mobile, 3 sm, 5 from md up */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-8 md:gap-12 mb-12 pb-12 border-b border-white/10">
            <div className="col-span-2 sm:col-span-3 md:col-span-1">
              <span
                className="font-black uppercase leading-none block mb-3"
                style={{ fontSize: 24, letterSpacing: "-0.05em" }}
              >
                ICOMSE
              </span>
              <p className="text-[12px] text-neutral-300 leading-relaxed font-medium max-w-sm">
                Internet Commerce for Small and Medium Enterprises — helping
                businesses list products and reach more customers online.
              </p>
              <div className="flex items-center gap-2 mt-6">
                {["APP STORE", "GOOGLE PLAY"].map((s) => (
                  <div key={s} className="border border-white/20 px-3 py-2">
                    <span className="text-[9px] tracking-[0.18em] uppercase font-semibold">
                      {s}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {FOOTER_COLS.map((col) => (
              <div key={col.heading}>
                <MicroLabel className="!text-[#F4C86A]">
                  {col.heading}
                </MicroLabel>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => {
                    const destination = FOOTER_LINK_DESTINATIONS[link];

                    return (
                      <li key={link}>
                        {destination ? (
                          <Link
                            to={destination}
                            className="text-[12px] text-neutral-400 hover:text-white font-medium transition-colors"
                          >
                            {link}
                          </Link>
                        ) : (
                          <a
                            href="#"
                            className="text-[12px] text-neutral-400 hover:text-white font-medium transition-colors"
                          >
                            {link}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          {/* Payment methods — wraps on mobile */}
          <div className="flex flex-wrap items-center gap-4 mb-8 pb-8 border-b border-white/10">
            <MicroLabel className="!text-[#F4C86A]">
              Accepted Payments
            </MicroLabel>
            <div className="flex flex-wrap items-center gap-2">
              {["VISA", "MASTERCARD", "VERVE", "PAYSTACK", "OPAY", "USSD"].map(
                (m) => (
                  <div key={m} className="border border-white/20 px-2.5 py-1">
                    <span className="text-[9px] tracking-[0.15em] uppercase font-black text-neutral-300">
                      {m}
                    </span>
                  </div>
                ),
              )}
            </div>
          </div>

          {/* Bottom — stacked on mobile */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <MicroLabel className="!text-[#F4C86A]">
              © 2026 ICOMSE. All Rights Reserved.
            </MicroLabel>
            <div className="flex flex-wrap justify-center items-center gap-4 sm:gap-6">
              {[
                "Privacy Policy",
                "Terms of Use",
                "Cookie Policy",
                "Sitemap",
              ].map((link) => (
                <a
                  key={link}
                  href="#"
                  className="text-[9px] tracking-[0.18em] uppercase font-semibold text-neutral-500 hover:text-white transition-colors"
                >
                  {link}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
