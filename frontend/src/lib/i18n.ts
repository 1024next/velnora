import { useShopStore } from "../stores/useShopStore";
import type { Category, OrderStatus, Product } from "../types/shop";

export type Locale = "zh" | "en";

const messages = {
  zh: {
    // Tabs & common
    "tab.home": "首页",
    "tab.shop": "选购",
    "tab.cart": "口袋",
    "tab.account": "我的",
    "common.search": "搜索",
    "common.back": "返回",
    "common.close": "关闭",
    "common.all": "全部",
    "common.items": "件",
    "common.ordersUnit": "单",
    "common.stockLeft": "剩",
    "common.soldOut": "已售罄",
    "common.goShop": "去选购",
    "common.langName": "简体中文",

    // Categories
    "cat.incense": "线香",
    "cat.vessel": "器物",
    "cat.textile": "织物",
    "cat.candle": "烛火",

    // Home
    "home.featuredBadge": "主推新品",
    "home.searchPlaceholder": "搜索线香、器物、织物、烛火",
    "home.picks": "精选推荐",
    "home.allCount": "全部 {n} 件",
    "home.trending": "热销与新品",
    "home.goBrowse": "去选购",
    "home.loadMore": "下滑加载更多 · 已显示 {shown} / {total} 件",
    "home.loadedAll": "已展示全部 {total} 件商品",
    "home.inStockShip": "工作室现货直发",
    "home.notifications": "通知",
    "home.noNotifications": "暂无新通知",

    // Shop
    "shop.title": "选购",
    "shop.searchPlaceholder": "搜索商品名称、系列、香调",
    "shop.sortDefault": "综合",
    "shop.sortPriceAsc": "价格低到高",
    "shop.sortPriceDesc": "价格高到低",
    "shop.sortStock": "库存充足",
    "shop.empty": "没有找到相关商品，试试换个关键词。",
    "shop.viewGrid": "切换双列卡片",
    "shop.viewList": "切换列表视图",

    // Product
    "product.notFound": "没有找到这件商品",
    "product.notFoundDesc": "它可能已经下架或从目录中移除。",
    "product.addToCart": "加入购物袋",
    "product.addedToCart": "已放进口袋（共 {n} {unit}）",
    "product.viewCart": "去口袋看看（{n} {unit}）",
    "product.favorite": "收藏",
    "product.favorited": "已收藏",
    "product.share": "分享",
    "product.copied": "链接已复制",
    "product.spec": "规格",
    "product.origin": "产地",
    "product.scent": "香调",
    "product.burn": "燃烧时长",
    "product.stock": "库存",
    "product.pairsWith": "推荐搭配",

    // Cart
    "cart.title": "口袋",
    "cart.empty": "口袋还是空的",
    "cart.emptyDesc": "去挑几件喜欢的香氛或器物吧。",
    "cart.total": "合计",
    "cart.checkout": "去结算",
    "cart.recommend": "顺手搭配",

    // Checkout
    "checkout.title": "结算",
    "checkout.countSummary": "一共 {n} 件",
    "checkout.submit": "提交订单",
    "checkout.submitting": "正在提交...",
    "checkout.recipient": "收货人",
    "checkout.phone": "手机号",
    "checkout.address": "详细地址",
    "checkout.note": "订单备注",
    "checkout.notePlaceholder": "选填",
    "checkout.errMissing": "请完整填写收货人、手机号和地址",
    "checkout.errEmpty": "口袋是空的",

    // Orders
    "orders.title": "我的订单",
    "orders.empty": "暂无订单",
    "orders.emptyDesc": "下单后可在这里查看物流与状态。",
    "orders.detailTitle": "订单详情",
    "orders.reorder": "再来一单",
    "orders.status.pending": "待发货",
    "orders.status.shipped": "已发货",
    "orders.status.done": "已完成",

    // Account
    "account.title": "我的",
    "account.loginTitle": "登录 / 注册",
    "account.loginSub": "登录账号，管理订单与收藏",
    "account.pendingBanner": "有一笔订单待发货",
    "account.orderNo": "订单号 {id}",
    "account.pending": "待发货",
    "account.pendingDesc": "等待商家发货",
    "account.shipped": "已发货",
    "account.shippedDesc": "运输中或已送达",
    "account.myOrders": "我的订单",
    "account.ordersCount": "共 {n} 笔订单",
    "account.noOrders": "暂无订单",
    "account.myFavorites": "我的收藏",
    "account.favCount": "已收藏 {n} 件",
    "account.noFav": "暂无收藏",
    "account.address": "收货地址",
    "account.addAddress": "点击添加收货地址",
    "account.language": "语言设置",
    "account.languageDesc": "简体中文",
    "account.storeInfo": "门店信息",
    "account.currentAccount": "当前账号",
    "account.logout": "退出登录",
    "account.offlineStore": "线下门店",
    "account.hours": "营业时间",
    "account.shipping": "发货说明",
    "account.favEmpty": "收藏夹为空，浏览商品时点击心形即可收藏。",
    "account.addressTitle": "收货地址",
    "account.addressDesc": "结算时将自动使用此处保存的默认地址。",
    "account.saveAddress": "保存地址",

    // Auth
    "auth.welcome": "欢迎回来",
    "auth.create": "创建新账号",
    "auth.loginSub": "登录你的账号，同步订单与收藏",
    "auth.registerSub": "只需几步，开启专属购物体验",
    "auth.login": "登录",
    "auth.register": "注册",
    "auth.phone": "手机号",
    "auth.phonePlaceholder": "请输入 11 位手机号",
    "auth.nickname": "昵称（选填）",
    "auth.nicknamePlaceholder": "设置你的昵称",
    "auth.password": "密码",
    "auth.passwordPlaceholder": "请输入至少 6 位密码",
    "auth.confirm": "确认密码",
    "auth.confirmPlaceholder": "请再次输入密码",
    "auth.submitLogin": "立即登录",
    "auth.submitRegister": "注册并登录",
    "auth.loggingIn": "正在登录...",
    "auth.registering": "正在注册...",
    "auth.demoFill": "一键填入体验账号（13800138000 / 123456）",
    "auth.noAccount": "还没有账号？",
    "auth.hasAccount": "已有账号？",
    "auth.goRegister": "立即注册",
    "auth.goLogin": "去登录",
    "auth.errPhone": "请输入正确的手机号",
    "auth.errPwd": "密码长度不能少于 6 位",
    "auth.errConfirm": "两次输入的密码不一致",
  },
  en: {
    // Tabs & common
    "tab.home": "Home",
    "tab.shop": "Shop",
    "tab.cart": "Bag",
    "tab.account": "Me",
    "common.search": "Search",
    "common.back": "Back",
    "common.close": "Close",
    "common.all": "All",
    "common.items": "items",
    "common.ordersUnit": "",
    "common.stockLeft": "Left",
    "common.soldOut": "Sold out",
    "common.goShop": "Browse Shop",
    "common.langName": "English",

    // Categories
    "cat.incense": "Incense",
    "cat.vessel": "Vessels",
    "cat.textile": "Textiles",
    "cat.candle": "Candles",

    // Home
    "home.featuredBadge": "Featured",
    "home.searchPlaceholder": "Search incense, vessels, textiles, candles",
    "home.picks": "Editor's Picks",
    "home.allCount": "All {n} items",
    "home.trending": "Trending & New",
    "home.goBrowse": "Shop all",
    "home.loadMore": "Scroll for more · {shown} / {total}",
    "home.loadedAll": "Showing all {total} products",
    "home.inStockShip": "Ships directly from studio",
    "home.notifications": "Notifications",
    "home.noNotifications": "No new notifications",

    // Shop
    "shop.title": "Shop",
    "shop.searchPlaceholder": "Search by name, series, or scent",
    "shop.sortDefault": "Featured",
    "shop.sortPriceAsc": "Price ↑",
    "shop.sortPriceDesc": "Price ↓",
    "shop.sortStock": "In Stock",
    "shop.empty": "No matching products found. Try another keyword.",
    "shop.viewGrid": "Grid view",
    "shop.viewList": "List view",

    // Product
    "product.notFound": "Product not found",
    "product.notFoundDesc": "This item may have been removed from the catalog.",
    "product.addToCart": "Add to Bag",
    "product.addedToCart": "In Bag ({n} added)",
    "product.viewCart": "View Bag ({n})",
    "product.favorite": "Favorite",
    "product.favorited": "Saved",
    "product.share": "Share",
    "product.copied": "Link copied",
    "product.spec": "Spec",
    "product.origin": "Origin",
    "product.scent": "Scent",
    "product.burn": "Burn time",
    "product.stock": "Stock",
    "product.pairsWith": "Pairs well with",

    // Cart
    "cart.title": "Bag",
    "cart.empty": "Your bag is empty",
    "cart.emptyDesc": "Explore our curated scents and objects.",
    "cart.total": "Total",
    "cart.checkout": "Checkout",
    "cart.recommend": "You may also like",

    // Checkout
    "checkout.title": "Checkout",
    "checkout.countSummary": "{n} items total",
    "checkout.submit": "Place Order",
    "checkout.submitting": "Submitting...",
    "checkout.recipient": "Recipient",
    "checkout.phone": "Phone",
    "checkout.address": "Address",
    "checkout.note": "Note",
    "checkout.notePlaceholder": "Optional",
    "checkout.errMissing": "Please enter recipient, phone, and address",
    "checkout.errEmpty": "Your bag is empty",

    // Orders
    "orders.title": "My Orders",
    "orders.empty": "No orders yet",
    "orders.emptyDesc": "Your orders and delivery progress will appear here.",
    "orders.detailTitle": "Order Details",
    "orders.reorder": "Order Again",
    "orders.status.pending": "Pending",
    "orders.status.shipped": "Shipped",
    "orders.status.done": "Delivered",

    // Account
    "account.title": "Me",
    "account.loginTitle": "Sign In / Sign Up",
    "account.loginSub": "Sync your orders and saved items",
    "account.pendingBanner": "1 order awaiting shipment",
    "account.orderNo": "Order #{id}",
    "account.pending": "Pending",
    "account.pendingDesc": "Preparing to ship",
    "account.shipped": "Shipped",
    "account.shippedDesc": "In transit or delivered",
    "account.myOrders": "My Orders",
    "account.ordersCount": "{n} orders",
    "account.noOrders": "No orders yet",
    "account.myFavorites": "Favorites",
    "account.favCount": "{n} saved",
    "account.noFav": "No saved items",
    "account.address": "Shipping Address",
    "account.addAddress": "Add shipping address",
    "account.language": "Language",
    "account.languageDesc": "English",
    "account.storeInfo": "Store Info",
    "account.currentAccount": "Signed In",
    "account.logout": "Sign Out",
    "account.offlineStore": "Studio",
    "account.hours": "Hours",
    "account.shipping": "Shipping",
    "account.favEmpty": "No favorites yet. Tap the heart icon on any product to save it.",
    "account.addressTitle": "Shipping Address",
    "account.addressDesc": "Saved address will be pre-filled at checkout.",
    "account.saveAddress": "Save Address",

    // Auth
    "auth.welcome": "Welcome back",
    "auth.create": "Create account",
    "auth.loginSub": "Sign in to sync your orders and favorites",
    "auth.registerSub": "Create an account in seconds",
    "auth.login": "Sign In",
    "auth.register": "Sign Up",
    "auth.phone": "Phone",
    "auth.phonePlaceholder": "Enter phone number",
    "auth.nickname": "Nickname (optional)",
    "auth.nicknamePlaceholder": "How should we call you?",
    "auth.password": "Password",
    "auth.passwordPlaceholder": "At least 6 characters",
    "auth.confirm": "Confirm Password",
    "auth.confirmPlaceholder": "Re-enter password",
    "auth.submitLogin": "Sign In",
    "auth.submitRegister": "Create Account",
    "auth.loggingIn": "Signing in...",
    "auth.registering": "Creating account...",
    "auth.demoFill": "Fill demo account (13800138000 / 123456)",
    "auth.noAccount": "Don't have an account?",
    "auth.hasAccount": "Already have an account?",
    "auth.goRegister": "Sign Up",
    "auth.goLogin": "Sign In",
    "auth.errPhone": "Please enter a valid phone number",
    "auth.errPwd": "Password must be at least 6 characters",
    "auth.errConfirm": "Passwords do not match",
  },
} as const;

export type MessageKey = keyof (typeof messages)["zh"];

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

  const catLabel = (category: Category): string => t(`cat.${category}` as MessageKey);
  const statusLabel = (status: OrderStatus): string => t(`orders.status.${status}` as MessageKey);
  const productText = (product: Product, field: "name" | "summary" | "note" | "series"): string => {
    if (locale === "en") {
      if (field === "name" && product.nameEn) return product.nameEn;
      if (field === "summary" && product.summaryEn) return product.summaryEn;
      if (field === "note" && product.noteEn) return product.noteEn;
      if (field === "series" && product.seriesEn) return product.seriesEn;
    }
    return product[field];
  };

  return { locale, setLocale, t, catLabel, statusLabel, productText };
}
