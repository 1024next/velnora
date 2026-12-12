import { categoryIds } from "./categories";
import type { Category, Product } from "../types/shop";

export type ShopSortKey = "default" | "price-asc" | "price-desc" | "sales-desc" | "rating-desc";
export type ShopViewMode = "grid" | "list";

export interface ShopFilters { priceMin: string; priceMax: string; inStock: boolean; minRating: number }

export interface ShopViewCache {
  shown: Product[];
  total: number;
  page: number;
  hasMore: boolean;
  query: string;
  sort: string;
  view: ShopViewMode;
  filters?: ShopFilters;
}

export const shopViewCache = new Map<string, ShopViewCache>();
export const shopSortOptions: Exclude<ShopSortKey, "default">[] = [
  "price-asc",
  "price-desc",
  "sales-desc",
  "rating-desc",
];

export function selectedShopSorts(sort: string): Exclude<ShopSortKey, "default">[] {
  return sort
    .split(",")
    .filter((key): key is Exclude<ShopSortKey, "default"> => shopSortOptions.includes(key as Exclude<ShopSortKey, "default">));
}

export function toggleShopSort(currentSort: string, key: ShopSortKey): string {
  if (key === "default") return "default";
  const current = selectedShopSorts(currentSort);
  const withoutOtherPrice = current.filter((item) => !(key.startsWith("price-") && item.startsWith("price-")));
  const next = withoutOtherPrice.includes(key)
    ? withoutOtherPrice.filter((item) => item !== key)
    : [...withoutOtherPrice, key];
  return next.length > 0 ? next.join(",") : "default";
}

const categorySet = new Set<Category>(categoryIds);

export function isShopCategory(value: string | undefined): value is Category {
  return value !== undefined && categorySet.has(value as Category);
}
