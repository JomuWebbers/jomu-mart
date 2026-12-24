import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { AuthRequest } from "../middleware/authMiddleware";
import { validateBulkPricing } from "../lib/bulkPricing";

const MAX_WARRANTY_LENGTH = 250;

export const getProducts = async (req: Request, res: Response) => {
  try {
    const category =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    const searchTerm =
      typeof req.query.q === "string" ? req.query.q.trim() : "";

    if (req.query.q !== undefined && typeof req.query.q !== "string") {
      return res.status(400).json({ message: "Search query must be a single string" });
    }
    if (searchTerm.length > 120) {
      return res.status(400).json({ message: "Search query must be 120 characters or fewer" });
    }

    const searchWords = searchTerm
      .toLocaleLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const products = await prisma.product.findMany({
      where: {
        status: "approved",
        ...(category ? { category } : {}),
        ...(searchWords.length > 0
          ? {
              AND: searchWords.map((word) => ({
                OR: [
                  { name: { contains: word, mode: "insensitive" as const } },
                  { category: { contains: word, mode: "insensitive" as const } },
                  { subcategory: { contains: word, mode: "insensitive" as const } },
                  { description: { contains: word, mode: "insensitive" as const } },
                ],
              })),
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      ...(searchWords.length > 0 ? { take: 8 } : {}),
    });

    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch products" });
  }
};

export const getProductCollections = async (_req: Request, res: Response) => {
  try {
    const trendingSince = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [products, deliveredOrders] = await Promise.all([
      prisma.product.findMany({
        where: { status: "approved", stock: { gt: 0 } },
        select: { id: true, createdAt: true },
      }),
      prisma.order.findMany({
        where: { status: "Delivered" },
        select: { items: true, createdAt: true },
      }),
    ]);

    const productIds = new Set(products.map((product) => product.id));
    const allTimeSales = new Map<string, number>();
    const recentSales = new Map<string, number>();

    for (const order of deliveredOrders) {
      if (!Array.isArray(order.items)) continue;

      for (const item of order.items) {
        if (typeof item !== "object" || item === null || Array.isArray(item)) {
          continue;
        }

        const productId = "productId" in item ? item.productId : undefined;
        if (typeof productId !== "string" || !productIds.has(productId)) continue;

        const quantityValue = "qty" in item ? item.qty : undefined;
        const quantity =
          typeof quantityValue === "number" &&
          Number.isFinite(quantityValue) &&
          quantityValue > 0
            ? quantityValue
            : 1;

        allTimeSales.set(
          productId,
          (allTimeSales.get(productId) ?? 0) + quantity,
        );
        if (order.createdAt >= trendingSince) {
          recentSales.set(
            productId,
            (recentSales.get(productId) ?? 0) + quantity,
          );
        }
      }
    }

    const newestFirst = (a: (typeof products)[number], b: (typeof products)[number]) =>
      b.createdAt.getTime() - a.createdAt.getTime();
    const bestSellingIds = products
      .filter((product) => (allTimeSales.get(product.id) ?? 0) > 0)
      .sort(
        (a, b) =>
          (allTimeSales.get(b.id) ?? 0) -
            (allTimeSales.get(a.id) ?? 0) ||
          newestFirst(a, b),
      )
      .map((product) => product.id);
    const trendingIds = products
      .filter((product) => (recentSales.get(product.id) ?? 0) > 0)
      .sort(
        (a, b) =>
          (recentSales.get(b.id) ?? 0) -
            (recentSales.get(a.id) ?? 0) ||
          newestFirst(a, b),
      )
      .map((product) => product.id);

    res.json({ bestSellingIds, trendingIds });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load product collections" });
  }
};

export const getAdminProducts = async (_req: Request, res: Response) => {
  try {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch products" });
  }
};

export const getProductById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!id || Array.isArray(id)) {
      return res.status(400).json({ message: "Product id is required" });
    }

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            avatar: true,
            createdAt: true,
            isTrustedVendor: true,
            whatsappNumber: true,
            shareWhatsApp: true,
            trustedVendorBusinessName: true,
            trustedVendorLocation: true,
          },
        },
      },
    });
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const isOwner = req.userId === product.sellerId;
    const isAdminUser = req.userRole === "admin";

    if (product.status !== "approved" && !isOwner && !isAdminUser) {
      return res.status(404).json({ message: "Product not found" });
    }

    const activeListingCount = await prisma.product.count({
      where: { sellerId: product.sellerId, status: "approved" },
    });
    const {
      shareWhatsApp,
      whatsappNumber,
      ...sellerProfile
    } = product.seller;

    res.json({
      ...product,
      seller: {
        ...sellerProfile,
        whatsappNumber: shareWhatsApp ? whatsappNumber : null,
        trustedVendorBusinessName: product.seller.isTrustedVendor
          ? product.seller.trustedVendorBusinessName
          : null,
        trustedVendorLocation: product.seller.isTrustedVendor
          ? product.seller.trustedVendorLocation
          : null,
        activeListingCount,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch product" });
  }
};

export const createProduct = async (req: AuthRequest, res: Response) => {
  try {
    const sellerId = req.userId;
    if (!sellerId) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const {
      name,
      description,
      price,
      originalPrice,
      image,
      images,
      category,
      subcategory: incomingSubcategory,
      subCategory,
      stock,
      negotiable,
      fulfillmentMethod,
      sellerState,
      sellerLga,
      sellerAddress,
      deliveryDays,
      bulkPricing: incomingBulkPricing,
      warranty,
      chargesDeliveryFee,
      deliveryFeeAmount,
    } = req.body;

    const subcategory = incomingSubcategory ?? subCategory;

    const numericPrice = Number(price);
    const numericOriginalPrice = originalPrice === undefined || originalPrice === null || originalPrice === "" ? 0 : Number(originalPrice);
    const numericStock = stock === undefined || stock === null || stock === "" ? 0 : Number(stock);
    const numericDeliveryDays = deliveryDays === undefined || deliveryDays === null || deliveryDays === "" ? null : Number(deliveryDays);
    const numericDeliveryFee = deliveryFeeAmount === undefined || deliveryFeeAmount === null || deliveryFeeAmount === "" ? 0 : Number(deliveryFeeAmount);
    const imageList = Array.isArray(images) && images.length > 0 ? images : [image];

    if (typeof name !== "string" || !name.trim() || !Number.isFinite(numericPrice) || numericPrice <= 0 || typeof image !== "string" || !image || typeof category !== "string" || !category) {
      return res
        .status(400)
        .json({ message: "Name, price, image, and category are required" });
    }
    if (!Number.isFinite(numericOriginalPrice) || numericOriginalPrice < 0 || !Number.isInteger(numericStock) || numericStock < 0) {
      return res.status(400).json({ message: "Price and stock values must be valid positive amounts" });
    }
    if (!Array.isArray(imageList) || imageList.length > 5 || imageList.some((url) => typeof url !== "string" || !url)) {
      return res.status(400).json({ message: "Provide up to five valid product image URLs" });
    }
    if (fulfillmentMethod && fulfillmentMethod !== "dropoff" && fulfillmentMethod !== "pickup") {
      return res.status(400).json({ message: "Fulfillment method must be dropoff or pickup" });
    }
    if (fulfillmentMethod === "pickup" && (!sellerState || !sellerLga || !sellerAddress)) {
      return res.status(400).json({ message: "Pickup state, LGA, and address are required" });
    }
    if ((numericDeliveryDays !== null && (!Number.isInteger(numericDeliveryDays) || numericDeliveryDays < 1)) || !Number.isFinite(numericDeliveryFee) || numericDeliveryFee < 0) {
      return res.status(400).json({ message: "Delivery estimate and fee must be valid non-negative amounts" });
    }
    if (
      warranty !== undefined &&
      warranty !== null &&
      (typeof warranty !== "string" || warranty.trim().length > MAX_WARRANTY_LENGTH)
    ) {
      return res.status(400).json({
        message: `Warranty details must be ${MAX_WARRANTY_LENGTH} characters or fewer`,
      });
    }
    const bulkPricingValidation = validateBulkPricing(
      incomingBulkPricing,
      numericPrice,
    );
    if (!bulkPricingValidation.valid) {
      return res.status(400).json({ message: bulkPricingValidation.message });
    }

    const status = req.userRole === "admin" ? "approved" : "pending";

    // Track lifetime listings so the free quota cannot be reset by deleting products.
    // Admins bypass listing fees entirely, so they do not consume quota.
    if (req.userRole !== "admin") {
      await prisma.user.update({
        where: { id: sellerId },
        data: { freeListingsUsed: { increment: 1 } },
      });
    }

    const product = await prisma.product.create({
      data: {
        // name,
        name: name.trim(),
        description,
        price: numericPrice,
        originalPrice: numericOriginalPrice,
        warranty:
          typeof warranty === "string" && warranty.trim()
            ? warranty.trim()
            : null,
        ...(bulkPricingValidation.tiers.length > 0
          ? {
              bulkPricing:
                bulkPricingValidation.tiers as Prisma.InputJsonValue,
            }
          : {}),
        image,
        images: imageList,
        category,
        subcategory,
        stock: numericStock,
        negotiable: negotiable ?? "no",
        fulfillmentMethod: fulfillmentMethod ?? "dropoff",
        sellerState: sellerState || null,
        sellerLga: sellerLga || null,
        sellerAddress: sellerAddress || null,
        deliveryDays: numericDeliveryDays,
        chargesDeliveryFee: chargesDeliveryFee === true,
        deliveryFeeAmount: numericDeliveryFee,
        sellerId,
        status,
      },
    })


    res.status(201).json(product);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res
        .status(409)
        .json({ message: "A product with this value already exists" });
    }
    console.error(error);
    res.status(500).json({ message: "Failed to create product" });
  }
};

export const updateProduct = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!id || Array.isArray(id)) {
      return res.status(400).json({ message: "Product id is required" });
    }

    //Only allow specific fields to be updated
    const allowedFields = [
      "name",
      "description",
      "price",
      "originalPrice",
      "image",
      "images",
      "category",
      "subcategory",
      "stock",
      "status",
      "negotiable",
      "fulfillmentMethod",
      "sellerState",
      "sellerLga",
      "sellerAddress",
      "deliveryDays",
      "bulkPricing",
      "warranty",
      "sameDayDeliveryApproved",
      "chargesDeliveryFee",
      "deliveryFeeAmount"
    ];

    if (
      "sameDayDeliveryApproved" in req.body &&
      typeof req.body.sameDayDeliveryApproved !== "boolean"
    ) {
      return res.status(400).json({
        message: "Same-day delivery approval must be a boolean",
      });
    }

    // Guard against typos in the allowlist above: a misspelled field would
    // otherwise be silently dropped and the admin would think the edit saved.
    const productFields = new Set(Object.keys(prisma.product.fields));
    const mistyped = allowedFields.filter((field) => !productFields.has(field));
    if (mistyped.length > 0) {
      console.error(`updateProduct allowlist contains unknown fields: ${mistyped.join(", ")}`);
    }

    const updateData: any = {};
    for (const field of allowedFields) {
      if (field !== "bulkPricing" && field !== "warranty" && field in req.body) {
        updateData[field] = req.body[field];
      }
    }

    if ("warranty" in req.body) {
      const warranty = req.body.warranty;
      if (
        warranty !== null &&
        (typeof warranty !== "string" ||
          warranty.trim().length > MAX_WARRANTY_LENGTH)
      ) {
        return res.status(400).json({
          message: `Warranty details must be ${MAX_WARRANTY_LENGTH} characters or fewer`,
        });
      }
      updateData.warranty =
        typeof warranty === "string" && warranty.trim()
          ? warranty.trim()
          : null;
    }

    if ("bulkPricing" in req.body || "price" in req.body) {
      const currentProduct = await prisma.product.findUnique({
        where: { id },
        select: { price: true, bulkPricing: true },
      });
      if (!currentProduct) {
        return res.status(404).json({ message: "Product not found" });
      }

      const nextPrice = Number(req.body.price ?? currentProduct.price);
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        return res.status(400).json({ message: "Product price must be greater than zero" });
      }
      const incomingPricing =
        "bulkPricing" in req.body
          ? req.body.bulkPricing
          : currentProduct.bulkPricing;
      const bulkPricingValidation = validateBulkPricing(
        incomingPricing,
        nextPrice,
      );
      if (!bulkPricingValidation.valid) {
        return res.status(400).json({ message: bulkPricingValidation.message });
      }
      if ("bulkPricing" in req.body) {
        updateData.bulkPricing =
          bulkPricingValidation.tiers.length > 0
            ? (bulkPricingValidation.tiers as Prisma.InputJsonValue)
            : Prisma.DbNull;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({message: "No valid fields to update"})
    }

    const product = await prisma.product.update({
      where: { id },
      data: updateData,
    });

    res.json(product);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return res.status(404).json({ message: "Product not found" });
    }
    console.error(error);
    res.status(500).json({ message: "Failed to update product" });
  }
};



export const deleteProduct = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!id || Array.isArray(id)) {
      return res.status(400).json({ message: "Product id is required" });
    }

    await prisma.product.delete({ where: { id } });

    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return res.status(404).json({ message: "Product not found" });
    }
    console.error(error);
    res.status(500).json({ message: "Failed to delete product" });
  }
};

export const getMyListings = async (req: AuthRequest, res: Response) => {
  try {
    const sellerId = req.userId;
    if (!sellerId) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const products = await prisma.product.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
    });

    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch your listings" });
  }
};

export const reviewListing = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!id || Array.isArray(id)) {
      return res.status(400).json({ message: "Product id is required" });
    }
    if (status !== "approved" && status !== "rejected") {
      return res
        .status(400)
        .json({ message: 'Status must be "approved" or "rejected"' });
    }

    

    const listing = await prisma.product.findUnique({
  where: { id },
  select: {
    listingFeePaid: true,
    seller: { select: { role: true } },
  },
});

if (!listing) {
  return res.status(404).json({ message: "Product not found" });
}

if (
  status === "approved" &&
  listing.seller.role !== "admin" &&
  !listing.listingFeePaid
) {
  return res.status(402).json({
    message: "The seller must pay this month's listing fee before approval",
  });
}

    const product = await prisma.product.update({
      where: { id },
      data: { status },
    });

    res.json(product);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return res.status(404).json({ message: "Product not found" });
    }
    console.error(error);
    res.status(500).json({ message: "Failed to review listing" });
  }
};


export const getPendingListings = async (_req: AuthRequest, res: Response) => {
  try {
    const products = await prisma.product.findMany({
      where: { status: "pending", listingFeePaid: true },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch pending listings" });
  }
};



