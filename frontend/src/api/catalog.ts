import { apiRequest, queryString } from "./client";
import type { Locale } from "../lib/i18n";
import type { Product, ProductPageResult, Shop } from "../types/shop";

export const catalogApi = {
  shop: (locale: Locale) => apiRequest<Shop>("/api/shop", { locale }),
  featuredProducts: (locale: Locale) => apiRequest<Product[]>("/api/home/featured-products", { locale }),
  products: (params: { page?: number; pageSize?: number; category?: string; q?: string; sort?: string; priceMin?: number; priceMax?: number; inStock?: boolean; minRating?: number; excludeFeatured?: boolean }, locale: Locale) => {
    const { inStock, excludeFeatured, ...query } = params;
    return apiRequest<ProductPageResult>(`/api/products?${queryString({ ...query, inStock: inStock ? 1 : undefined, excludeFeatured: excludeFeatured ? 1 : undefined })}`, { locale });
  },
  product: (id: string, locale: Locale) => apiRequest<Product>(`/api/products/${encodeURIComponent(id)}`, { locale }),
};
