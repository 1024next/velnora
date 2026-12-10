import { create } from "zustand";
import { persist } from "zustand/middleware";
import { seedCatalog } from "../lib/seed";
import type { Locale } from "../lib/i18n";
import type { Address, CartLine, Catalog, Contact, CustomerUser, Order } from "../types/shop";

interface ShopState {
  catalog: Catalog;
  cart: CartLine[];
  orders: Order[];
  favorites: string[];
  address: Address | null;
  token: string;
  user: CustomerUser | null;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  refreshCatalog: () => Promise<void>;
  refreshOrders: () => Promise<void>;
  refreshMe: () => Promise<void>;
  login: (phone: string, password: string) => Promise<CustomerUser>;
  register: (phone: string, password: string, nickname: string) => Promise<CustomerUser>;
  logout: () => Promise<void>;
  addToCart: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  toggleFavorite: (productId: string) => void;
  saveAddress: (address: Address) => void;
  placeOrder: (contact: Contact, productIds?: string[]) => Promise<Order>;
  confirmReceipt: (orderId: string) => Promise<void>;
}

function readInitialLocale(): Locale {
  try {
    const direct = localStorage.getItem("velnora-locale");
    if (direct === "zh" || direct === "en" || direct === "vi") return direct;
    const raw = localStorage.getItem("velnora-shop-store");
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { locale?: string } };
      const saved = parsed?.state?.locale;
      if (saved === "zh" || saved === "en" || saved === "vi") return saved;
    }
  } catch {
    /* ignore storage errors */
  }
  return "zh";
}

function applyHtmlLang(locale: Locale) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale === "en" ? "en" : locale === "vi" ? "vi" : "zh-CN";
  }
}

const initialLocale = readInitialLocale();
applyHtmlLang(initialLocale);

export const useShopStore = create<ShopState>()(
  persist(
    (set, get) => ({
      catalog: seedCatalog,
      cart: [],
      orders: [],
      favorites: [],
      address: null,
      token: "",
      user: null,
      locale: initialLocale,
      setLocale: (locale) => {
        try {
          localStorage.setItem("velnora-locale", locale);
        } catch {
          /* ignore */
        }
        applyHtmlLang(locale);
        set({ locale });
        void get().refreshCatalog();
      },

      refreshCatalog: async () => {
        try {
          const locale = get().locale;
          const res = await fetch("/api/catalog", {
            headers: {
              "Accept-Language": locale,
              "X-Locale": locale,
            },
          });
          if (!res.ok) return;
          const data = (await res.json()) as Catalog;
          if (data.shop && Array.isArray(data.products)) {
            set({ catalog: data });
          }
        } catch {
          /* keep fallback catalog offline */
        }
      },

      refreshOrders: async () => {
        const current = get().orders;
        if (current.length === 0) return;
        const next = await Promise.all(
          current.map(async (order) => {
            try {
              const res = await fetch(`/api/orders/${order.id}`);
              if (!res.ok) return order;
              return (await res.json()) as Order;
            } catch {
              return order;
            }
          }),
        );
        set({ orders: next });
      },

      refreshMe: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const res = await fetch("/api/auth/me", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.status === 401) {
            set({ token: "", user: null });
            return;
          }
          if (!res.ok) return;
          const user = (await res.json()) as CustomerUser;
          set({ user });
        } catch {
          /* keep cached session offline */
        }
      },

      login: async (phone, password) => {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, password }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: CustomerUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          throw new Error(data.error || "登录失败");
        }
        set({ token: data.token, user: data.user });
        return data.user;
      },

      register: async (phone, password, nickname) => {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, password, nickname }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: CustomerUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          throw new Error(data.error || "注册失败");
        }
        set({ token: data.token, user: data.user });
        return data.user;
      },

      logout: async () => {
        const token = get().token;
        set({ token: "", user: null });
        if (!token) return;
        try {
          await fetch("/api/auth/logout", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
        } catch {
          /* ignore network errors on logout */
        }
      },

      addToCart: (productId) => {
        const product = get().catalog.products.find((item) => item.id === productId);
        if (!product || product.stock <= 0) return;
        set((state) => {
          const existing = state.cart.find((line) => line.productId === productId);
          const nextQty = (existing?.qty ?? 0) + 1;
          if (nextQty > product.stock) return state;
          if (!existing) {
            return { cart: [...state.cart, { productId, qty: 1 }] };
          }
          return {
            cart: state.cart.map((line) => (line.productId === productId ? { ...line, qty: nextQty } : line)),
          };
        });
      },

      setQty: (productId, qty) => {
        const product = get().catalog.products.find((item) => item.id === productId);
        const capped = Math.min(Math.max(qty, 0), product?.stock ?? qty);
        set((state) => ({
          cart:
            capped <= 0
              ? state.cart.filter((line) => line.productId !== productId)
              : state.cart.map((line) => (line.productId === productId ? { ...line, qty: capped } : line)),
        }));
      },

      confirmReceipt: async (orderId) => {
        const token = get().token;
        if (!token) throw new Error("请先登录");
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/confirm`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json().catch(() => ({}))) as Order & { error?: string };
        if (!res.ok) throw new Error(data.error || "确认收货没有成功");
        set((state) => ({
          orders: state.orders.map((order) => (order.id === orderId ? { ...order, status: data.status } : order)),
        }));
      },

      saveAddress: (address) => set({ address }),

      toggleFavorite: (productId) =>
        set((state) => ({
          favorites: state.favorites.includes(productId)
            ? state.favorites.filter((id) => id !== productId)
            : [productId, ...state.favorites],
        })),

      placeOrder: async (contact, productIds) => {
        const { cart, orders, refreshCatalog, token } = get();
        if (!token) throw new Error("请先登录再下单");
        const selected = productIds && productIds.length > 0 ? new Set(productIds) : null;
        const itemsToOrder = selected ? cart.filter((line) => selected.has(line.productId)) : cart;
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            items: itemsToOrder.map((line) => ({ productId: line.productId, qty: line.qty })),
            contact,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as Order & { error?: string };
        if (!res.ok) throw new Error(data.error || "订单没有提交");
        set({
          orders: [data, ...orders.filter((order) => order.id !== data.id)],
          cart: selected ? cart.filter((line) => !selected.has(line.productId)) : [],
          address: { name: contact.name, phone: contact.phone, address: contact.address },
        });
        void refreshCatalog();
        return data;
      },
    }),
    {
      name: "velnora-shop-store",
      partialize: (state) => ({
        catalog: state.catalog,
        cart: state.cart,
        orders: state.orders,
        favorites: state.favorites,
        address: state.address,
        token: state.token,
        user: state.user,
        locale: state.locale,
      }),
    },
  ),
);
