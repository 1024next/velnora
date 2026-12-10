export type Locale = "zh" | "en" | "vi";
export type CountKind = "item" | "order" | "review" | "unread";

export interface RegionOption {
  code: Locale;
  region: string;
  label: string;
  currency: string;
}

export const REGIONS: RegionOption[] = [
  { code: "zh", region: "中国 (China)", label: "简体中文", currency: "CNY · ¥" },
  { code: "en", region: "United States / Global", label: "English", currency: "USD · $" },
  { code: "vi", region: "Việt Nam", label: "Tiếng Việt", currency: "VND · ₫" },
];

export function formatPriceByLocale(cny: number, locale: Locale): string {
  if (locale === "en") return `$${(cny / 7.2).toFixed(2)}`;
  if (locale === "vi") {
    const vnd = Math.round((cny * 3500) / 1000) * 1000;
    return `${vnd.toLocaleString("vi-VN")}₫`;
  }
  return `¥${cny.toLocaleString("zh-CN")}`;
}

export function pricePartsByLocale(cny: number, locale: Locale): { prefix: string; amount: string; suffix: string } {
  if (locale === "en") return { prefix: "$", amount: (cny / 7.2).toFixed(2), suffix: "" };
  if (locale === "vi") {
    const vnd = Math.round((cny * 3500) / 1000) * 1000;
    return { prefix: "", amount: vnd.toLocaleString("vi-VN"), suffix: "₫" };
  }
  return { prefix: "¥", amount: cny.toLocaleString("zh-CN"), suffix: "" };
}

export function formatCountByLocale(n: number, kind: CountKind, locale: Locale): string {
  const num = n.toLocaleString(locale === "zh" ? "zh-CN" : locale === "vi" ? "vi-VN" : "en-US");
  if (locale === "en") {
    const one = n === 1;
    if (kind === "item") return `${num} ${one ? "item" : "items"}`;
    if (kind === "order") return `${num} ${one ? "order" : "orders"}`;
    if (kind === "review") return `${num} ${one ? "review" : "reviews"}`;
    return `${num} unread`;
  }
  if (locale === "vi") {
    if (kind === "item") return `${num} món`;
    if (kind === "order") return `${num} đơn`;
    if (kind === "review") return `${num} đánh giá`;
    return `${num} tin chưa đọc`;
  }
  if (kind === "item") return `${num} 件`;
  if (kind === "order") return `${num} 单`;
  if (kind === "review") return `${num} 条评价`;
  return `${num} 条未读消息`;
}

const UNIT_MAP: Record<string, { en: string; vi: string }> = {
  件: { en: "pc", vi: "cái" },
  盒: { en: "box", vi: "hộp" },
  瓶: { en: "bottle", vi: "chai" },
  罐: { en: "jar", vi: "hũ" },
  只: { en: "pc", vi: "cái" },
  条: { en: "pc", vi: "cái" },
  支: { en: "stick", vi: "cây" },
  对: { en: "pair", vi: "đôi" },
  杯: { en: "cup", vi: "ly" },
};

export function localizeUnit(zhUnit: string, locale: Locale): string {
  if (locale === "zh") return zhUnit;
  const entry = UNIT_MAP[zhUnit];
  if (!entry) return zhUnit;
  return locale === "en" ? entry.en : entry.vi;
}
