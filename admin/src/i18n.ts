import { ref } from "vue";

export type AdminLocale = "zh" | "en";

const STORAGE_KEY = "velnora-admin-locale";
const initial = (localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "zh") as AdminLocale;

export const locale = ref<AdminLocale>(initial);

export function setLocale(next: AdminLocale) {
  locale.value = next;
  localStorage.setItem(STORAGE_KEY, next);
}

export function toggleLocale() {
  setLocale(locale.value === "zh" ? "en" : "zh");
}

export function L(zh: string, en: string): string {
  return locale.value === "en" ? en : zh;
}

export function statusText(status: string): string {
  if (status === "pending") return L("待发出", "Pending");
  if (status === "shipped") return L("已发出", "Shipped");
  if (status === "done") return L("已完成", "Completed");
  return status;
}

export function catText(cat: string): string {
  if (cat === "incense") return L("线香", "Incense");
  if (cat === "vessel") return L("器物", "Vessels");
  if (cat === "textile") return L("织物", "Textiles");
  if (cat === "candle") return L("烛火", "Candles");
  return cat;
}

const dict = {
  zh: {
    "nav.dashboard": "数据概览",
    "nav.products": "商品管理",
    "nav.orders": "订单管理",
    "nav.reviews": "评价管理",
    "nav.support": "客服消息",
    "nav.customers": "客户列表",
    "nav.settings": "店铺设置",
    "nav.admins": "管理员账号",
    "nav.logout": "退出登录",
    "nav.checking": "正在校验登录状态...",
    "nav.admin": "管理后台",
    "product.back": "返回列表",
    "product.new": "新增商品",
    "product.edit": "编辑",
    "product.save": "保存商品",
    "product.basic": "基础信息（中文）",
    "product.i18nSection": "多语言预设（English）",
    "product.name": "商品名称",
    "product.category": "分类",
    "product.price": "价格（元）",
    "product.stock": "库存",
    "product.unit": "单位",
    "product.series": "系列",
    "product.summary": "一句话描述",
    "product.note": "补充备注",
    "product.spec": "规格",
    "product.origin": "产地",
    "product.scent": "香调（选填）",
    "product.burn": "燃烧时长（选填）",
    "product.pairsWith": "搭配商品 ID（选填）",
    "product.customId": "自定义编号（留空自动生成）",
    "product.image": "商品图片 URL",
    "product.featured": "设为首页主推新品",
    "product.nameEn": "英文名称 (Name EN)",
    "product.seriesEn": "英文系列 (Series EN)",
    "product.summaryEn": "英文描述 (Summary EN)",
    "product.noteEn": "英文备注 (Note EN)",
  },
  en: {
    "nav.dashboard": "Dashboard",
    "nav.products": "Products",
    "nav.orders": "Orders",
    "nav.reviews": "Reviews",
    "nav.support": "Support",
    "nav.customers": "Customers",
    "nav.settings": "Store Settings",
    "nav.admins": "Admins",
    "nav.logout": "Sign Out",
    "nav.checking": "Verifying session...",
    "nav.admin": "Admin Console",
    "product.back": "Back to List",
    "product.new": "New Product",
    "product.edit": "Edit",
    "product.save": "Save Product",
    "product.basic": "Basic Info (ZH)",
    "product.i18nSection": "Multilingual Preset (English)",
    "product.name": "Product Name",
    "product.category": "Category",
    "product.price": "Price (CNY)",
    "product.stock": "Stock",
    "product.unit": "Unit",
    "product.series": "Series",
    "product.summary": "Summary",
    "product.note": "Note",
    "product.spec": "Specification",
    "product.origin": "Origin",
    "product.scent": "Scent (Optional)",
    "product.burn": "Burn Time (Optional)",
    "product.pairsWith": "Pairs With ID (Optional)",
    "product.customId": "Custom Slug ID (Auto if empty)",
    "product.image": "Product Image URL",
    "product.featured": "Featured on Home",
    "product.nameEn": "Name (English)",
    "product.seriesEn": "Series (English)",
    "product.summaryEn": "Summary (English)",
    "product.noteEn": "Note (English)",
  },
} as const;

export type AdminKey = keyof (typeof dict)["zh"];

export function t(key: AdminKey): string {
  return dict[locale.value][key] ?? dict.zh[key] ?? key;
}
