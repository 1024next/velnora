import { useShopStore } from "../../stores/useShopStore";
import type { Category, OrderStatus, Product } from "../../types/shop";
import { en } from "./en";
import {
  formatCountByLocale,
  formatPriceByLocale,
  localizeUnit,
  pricePartsByLocale,
  REGIONS,
  type CountKind,
  type Locale,
  type RegionOption,
} from "./formatters";
import { vi } from "./vi";
import { zh, type MessageKey } from "./zh";

export { formatCountByLocale, formatPriceByLocale, localizeUnit, pricePartsByLocale, REGIONS };
export type { CountKind, Locale, MessageKey, RegionOption };

const messages: Record<Locale, Record<MessageKey, string>> = { zh, en, vi };

export function useI18n() {
  const locale = useShopStore((state) => state.locale);
  const setLocale = useShopStore((state) => state.setLocale);

  const t = (key: MessageKey, params?: Record<string, string | number>): string => {
    let text: string = messages[locale][key] ?? messages.zh[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  };

  const L = (zhText: string, enText: string, viText: string): string =>
    locale === "vi" ? viText : locale === "en" ? enText : zhText;
  const formatPrice = (cny: number): string => formatPriceByLocale(cny, locale);
  const priceParts = (cny: number) => pricePartsByLocale(cny, locale);
  const count = (n: number, kind: CountKind): string => formatCountByLocale(n, kind, locale);
  const unit = (zhUnit: string): string => localizeUnit(zhUnit, locale);
  const catLabel = (category: Category): string => t(`cat.${category}` as MessageKey);
  const statusLabel = (status: OrderStatus): string => t(`orders.status.${status}` as MessageKey);
  const productText = (product: Product, field: "name" | "summary" | "note" | "series"): string => {
    if (locale === "vi") {
      const viText = field === "name" ? product.nameVi : field === "summary" ? product.summaryVi : field === "note" ? product.noteVi : product.seriesVi;
      if (viText) return viText;
    }
    if (locale === "en" || locale === "vi") {
      if (field === "name" && product.nameEn) return product.nameEn;
      if (field === "summary" && product.summaryEn) return product.summaryEn;
      if (field === "note" && product.noteEn) return product.noteEn;
      if (field === "series" && product.seriesEn) return product.seriesEn;
    }
    return product[field];
  };

  return { locale, setLocale, t, L, formatPrice, priceParts, count, unit, catLabel, statusLabel, productText };
}
