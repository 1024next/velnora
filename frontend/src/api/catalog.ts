import { apiRequest, queryString } from "./client";
import type { Locale } from "../lib/i18n";
import type { CatalogProductsResponse, Product, ProductPageResult, Shop } from "../types/shop";

export const catalogApi = {
  catalog: (locale: Locale, page = 1, pageSize = 24) =>
    apiRequest<CatalogProductsResponse>(`/api/catalog?${queryString({ page, pageSize })}`, { locale }),
  shop: (locale: Locale) => apiRequest<Shop>("/api/shop", { locale }),
  products: (params: { page?: number; pageSize?: number; category?: string; q?: string; sort?: string }, locale: Locale) =>
    apiRequest<ProductPageResult>(`/api/products?${queryString(params)}`, { locale }),
  product: (id: string, locale: Locale) => apiRequest<Product>(`/api/products/${encodeURIComponent(id)}`, { locale }),
};
