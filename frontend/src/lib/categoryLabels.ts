import type { Category } from "../types/shop";
import type { Locale } from "./i18n/formatters";

const compactLabels: Record<Category, Record<Locale, string>> = {
  scent: { zh: "香品与艾草", en: "Incense & Moxa", vi: "Hương & ngải cứu" },
  tea: { zh: "茶叶与饮品", en: "Tea & Drinks", vi: "Trà & đồ uống" },
  tableware: { zh: "茶器与香具", en: "Tea & Incense Ware", vi: "Đồ trà & đồ hương" },
  textile: { zh: "家居布艺", en: "Home Textiles", vi: "Vải vóc gia dụng" },
};

export function compactCategoryLabel(category: Category, locale: Locale): string {
  return compactLabels[category][locale];
}
