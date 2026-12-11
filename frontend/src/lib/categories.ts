import type { Category } from "../types/shop";

export const categoryNavigation: ReadonlyArray<{ id: Category; icon: string }> = [
  { id: "scent", icon: "incense" },
  { id: "tea", icon: "vessel" },
  { id: "tableware", icon: "shelf" },
  { id: "textile", icon: "home" },
];

export const homeCategoryLines: Record<Category, Record<"zh" | "en" | "vi", [string, string]>> = {
  scent: { zh: ["香品", "艾草"], en: ["Incense", "Moxa"], vi: ["Hương liệu", "ngải cứu"] },
  tea: { zh: ["茶叶", "饮品"], en: ["Tea", "Drinks"], vi: ["Trà", "đồ uống"] },
  tableware: { zh: ["茶器", "香具"], en: ["Tea Ware", "Incense"], vi: ["Đồ trà", "Đồ hương"] },
  textile: { zh: ["家居", "布艺"], en: ["Home", "Textiles"], vi: ["Vải vóc", "gia dụng"] },
};

export const categoryIds: Category[] = categoryNavigation.map(({ id }) => id);
