import { apiRequest, queryString } from "./client";
import type { Locale } from "../lib/i18n";
import type { Catalog, Product, ProductPageResult } from "../types/shop";

export const catalogApi = {
  catalog: (locale: Locale, page = 1, pageSize = 24) =>
    apiRequest<Catalog>(`/api/catalog?${queryString({ page, pageSize })}`, { locale }),
  products: (params: { page?: number; pageSize?: number; category?: string; q?: string; sort?: string }, locale: Locale) =>
    apiRequest<ProductPageResult>(`/api/products?${queryString(params)}`, { locale }),
  product: (id: string, locale: Locale) => apiRequest<Product>(`/api/products/${encodeURIComponent(id)}`, { locale }),
};
