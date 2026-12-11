import { apiRequest, queryString } from "./client";
import type { Locale } from "../lib/i18n";
import type { Product, ProductPageResult, Shop } from "../types/shop";

export const catalogApi = {
  shop: (locale: Locale) => apiRequest<Shop>("/api/shop", { locale }),
  featuredProducts: (locale: Locale) => apiRequest<Product[]>("/api/home/featured-products", { locale }),
  products: (params: { page?: number; pageSize?: number; category?: string; q?: string; sort?: string }, locale: Locale) =>
    apiRequest<ProductPageResult>(`/api/products?${queryString(params)}`, { locale }),
  product: (id: string, locale: Locale) => apiRequest<Product>(`/api/products/${encodeURIComponent(id)}`, { locale }),
};
