import { useShopStore } from "../stores/useShopStore";
import type { OrderStatus } from "../types/shop";
import { formatPriceByLocale, type Locale } from "./i18n";

export function formatYuan(value: number, locale?: Locale) {
  return formatPriceByLocale(value, locale ?? useShopStore.getState().locale);
}

export function soldCount(productId: string) {
  let hash = 0;
  for (let i = 0; i < productId.length; i += 1) {
    hash = (hash * 31 + productId.charCodeAt(i)) % 1000;
  }
  return 120 + (hash % 860);
}

export function weekdayIndex(date = new Date()) {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
}

export function formatMonthDay(iso: string, locale?: Locale) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const loc = locale ?? useShopStore.getState().locale;
  if (loc === "en") {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  if (loc === "vi") {
    return `${date.getDate()}/${date.getMonth() + 1}`;
  }
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function iconFor(category: string) {
  if (category === "incense") return "incense";
  if (category === "vessel") return "vessel";
  if (category === "textile") return "textile";
  if (category === "candle") return "flame";
  return "shelf";
}

export const statusLabel: Record<OrderStatus, string> = {
  pending: "待发出",
  shipped: "已发出",
  done: "已完成",
};

export function statusSentence(status: OrderStatus) {
  if (status === "shipped") return "已经在路上";
  if (status === "done") return "已经送到";
  return "已经收下，明日寄出";
}
