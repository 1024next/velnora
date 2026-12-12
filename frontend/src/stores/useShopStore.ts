import { create } from "zustand";
import { persist } from "zustand/middleware";
import { accountApi, ApiError, catalogApi, customerAuthApi, orderApi } from "../api";
import { API_ERROR_CODES } from "../api/client";
import type { Locale } from "../lib/i18n";
import type { Address, CartLine, Catalog, Contact, CustomerUser, Notice, Order, Product } from "../types/shop";

let catalogRequestVersion = 0;
let ordersRequestVersion = 0;
let noticesRequestVersion = 0;
let cartSyncVersion = 0;
let favoritesSyncVersion = 0;
let cartSyncQueue = Promise.resolve();
let favoritesSyncQueue = Promise.resolve();

interface ShopState {
  catalog: Catalog;
  featuredProducts: Product[];
  catalogLoading: boolean;
  catalogPage: number;
  catalogHasMore: boolean;
  catalogLoadingMore: boolean;
  cart: CartLine[];
  orders: Order[];
  favorites: string[];
  address: Address | null;
  addresses: Address[];
  notices: Notice[];
  ordersLoading: boolean;
  ordersError: boolean;
  noticesLoading: boolean;
  noticesError: boolean;
  token: string;
  user: CustomerUser | null;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  refreshCatalog: () => Promise<void>;
  loadMoreProducts: () => Promise<void>;
  ensureProduct: (productId: string) => Promise<Product | null>;
  refreshOrders: () => Promise<void>;
  refreshNotices: () => Promise<void>;
  markNoticeRead: (id: string) => Promise<void>;
  markAllNoticesRead: () => Promise<void>;
  refreshPrivate: () => Promise<void>;
  refreshMe: () => Promise<void>;
  updateProfile: (nickname: string, phone: string, password: string) => Promise<CustomerUser>;
  login: (phone: string, password: string) => Promise<CustomerUser>;
  register: (phone: string, password: string, nickname: string) => Promise<CustomerUser>;
  logout: () => Promise<void>;
  addToCart: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  toggleFavorite: (productId: string) => void;
  saveAddress: (address: Address) => Promise<void>;
  selectAddress: (address: Address) => void;
  placeOrder: (contact: Contact, productIds?: string[], couponId?: number) => Promise<Order>;
  confirmReceipt: (orderId: string) => Promise<void>;
  cancelOrder: (orderId: string, reason: string) => Promise<void>;
  requestReturn: (orderId: string, reason: string) => Promise<void>;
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

const emptyCatalog: Catalog = {
  shop: { name: "", place: "", address: "", hours: "", shipNote: "" },
  products: [],
};

function emptyCustomerData() {
  return {
    orders: [] as Order[],
    cart: [] as CartLine[],
    favorites: [] as string[],
    address: null as Address | null,
    addresses: [] as Address[],
    notices: [] as Notice[],
    ordersLoading: false,
    ordersError: false,
    noticesLoading: false,
    noticesError: false,
  };
}

export const useShopStore = create<ShopState>()(
  persist(
    (set, get) => ({
      catalog: emptyCatalog,
      featuredProducts: [],
      catalogLoading: false,
      catalogPage: 1,
      catalogHasMore: false,
      catalogLoadingMore: false,
      cart: [],
      orders: [],
      favorites: [],
      address: null,
      addresses: [],
      notices: [],
      ordersLoading: false,
      ordersError: false,
      noticesLoading: false,
      noticesError: false,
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
        const requestVersion = ++catalogRequestVersion;
        set({ catalogLoading: true, catalogLoadingMore: false, catalogPage: 1, catalogHasMore: false });
        const locale = get().locale;
        try {
          const featuredRequest = catalogApi.featuredProducts(locale).then((featuredProducts) => {
            if (requestVersion === catalogRequestVersion && Array.isArray(featuredProducts)) {
              set({ featuredProducts });
            }
            return featuredProducts;
          }).catch(() => null);
          // Give the home hero a short head start, but don't let a slow featured
          // endpoint hold the product listing hostage.
          await Promise.race([
            featuredRequest,
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 800)),
          ]);
          if (requestVersion !== catalogRequestVersion) return;

          // Load the product listing after the hero gets a brief head start so
          // the visible storefront can paint progressively.
          const [data, shop] = await Promise.all([
            catalogApi.products({ page: 1, pageSize: 24, sort: "default", excludeFeatured: true }, locale),
            catalogApi.shop(locale).catch(() => null),
          ]);
          if (requestVersion !== catalogRequestVersion) return;
          if (Array.isArray(data.items)) {
            set((state) => ({
              catalog: { ...state.catalog, products: data.items },
              catalogPage: data.page ?? 1,
              catalogHasMore: data.hasMore,
            }));
          }
          set((state) => ({
            ...(shop ? { catalog: { ...state.catalog, shop } } : {}),
          }));
        } catch {
          if (requestVersion !== catalogRequestVersion) return;
          set((state) => ({ catalog: { ...state.catalog, products: [] } }));
        } finally {
          if (requestVersion === catalogRequestVersion) set({ catalogLoading: false });
        }
      },

      loadMoreProducts: async () => {
        const { catalogLoading, catalogLoadingMore, catalogPage, catalogHasMore, locale } = get();
        if (catalogLoading || catalogLoadingMore || !catalogHasMore) return;
        const requestVersion = catalogRequestVersion;
        const nextPage = catalogPage + 1;
        const pageSize = 24;
        set({ catalogLoadingMore: true });
        try {
          const data = await catalogApi.products({ page: nextPage, pageSize }, locale);
          if (requestVersion !== catalogRequestVersion) return;
          if (!Array.isArray(data.items)) return;
          set((state) => {
            const seen = new Set(state.catalog.products.map((p) => p.id));
            const merged = [...state.catalog.products];
            for (const item of data.items) {
              if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
              }
            }
            return {
              catalog: { ...state.catalog, products: merged },
              catalogPage: data.page ?? nextPage,
              catalogHasMore: data.hasMore,
            };
          });
        } catch {
          /* ignore network errors */
        } finally {
          if (requestVersion === catalogRequestVersion) set({ catalogLoadingMore: false });
        }
      },

      ensureProduct: async (productId: string) => {
        const existing = get().catalog.products.find((p) => p.id === productId);
        if (existing) return existing;
        try {
          const product = await catalogApi.product(productId, get().locale);
          set((state) => {
            if (state.catalog.products.some((p) => p.id === product.id)) return state;
            return {
              catalog: {
                ...state.catalog,
                products: [...state.catalog.products, product],
              },
            };
          });
          return product;
        } catch {
          return null;
        }
      },

      refreshOrders: async () => {
        const token = get().token;
        if (!token) return;
        const requestVersion = ++ordersRequestVersion;
        set({ ordersLoading: true, ordersError: false });
        try {
          const remote = await orderApi.list(token);
          if (requestVersion !== ordersRequestVersion || get().token !== token) return;
          if (Array.isArray(remote)) set({ orders: remote });
        } catch {
          if (requestVersion === ordersRequestVersion && get().token === token) set({ ordersError: true });
        } finally {
          if (requestVersion === ordersRequestVersion && get().token === token) set({ ordersLoading: false });
        }
      },

      refreshNotices: async () => {
        const token = get().token;
        if (!token) return;
        const requestVersion = ++noticesRequestVersion;
        set({ noticesLoading: true, noticesError: false });
        try {
          const notices = await accountApi.notices(token);
          if (requestVersion !== noticesRequestVersion || get().token !== token) return;
          if (Array.isArray(notices)) set({ notices });
        } catch {
          if (requestVersion === noticesRequestVersion && get().token === token) set({ noticesError: true });
        } finally {
          if (requestVersion === noticesRequestVersion && get().token === token) set({ noticesLoading: false });
        }
      },

      markNoticeRead: async (id) => {
        const token=get().token;if(!token) return;
        await accountApi.readNotices(token,{id});
        if (get().token !== token) return;
        set((state)=>({notices:state.notices.map((notice)=>notice.id===id?{...notice,read:true}:notice)}));
      },

      markAllNoticesRead: async () => {
        const token=get().token;if(!token) return;
        await accountApi.readNotices(token,{all:true});
        if (get().token !== token) return;
        set((state)=>({notices:state.notices.map((notice)=>({...notice,read:true}))}));
      },

      refreshPrivate: async () => {
        const token = get().token;
        if (!token) return;
        // Phase account sync: load the information used by visible account pages
        // first, then hydrate cart, addresses and favorites.
        await Promise.all([get().refreshOrders(), get().refreshNotices()]);
        if (get().token === token) await pullCommerce(get, set, token);
      },

      refreshMe: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const user = await customerAuthApi.me(token);
          if (get().token === token) set({ user });
        } catch (error) {
          if (get().token === token && error instanceof ApiError && error.code === API_ERROR_CODES.TOKEN_INVALID) {
            ordersRequestVersion += 1;
            noticesRequestVersion += 1;
            set({ token: "", user: null, ...emptyCustomerData() });
          }
          /* keep cached session offline */
        }
      },

      login: async (phone, password) => {
        const data = await customerAuthApi.login(phone, password);
        if (get().token) {
          ordersRequestVersion += 1;
          noticesRequestVersion += 1;
          cartSyncVersion += 1;
          favoritesSyncVersion += 1;
          set({ token: data.token, user: data.user, ...emptyCustomerData() });
        } else {
          set({ token: data.token, user: data.user, orders: [], notices: [], ordersLoading: false, ordersError: false, noticesLoading: false, noticesError: false });
        }
        void get().refreshPrivate();
        return data.user;
      },

      register: async (phone, password, nickname) => {
        const data = await customerAuthApi.register(phone, password, nickname);
        if (get().token) {
          ordersRequestVersion += 1;
          noticesRequestVersion += 1;
          cartSyncVersion += 1;
          favoritesSyncVersion += 1;
          set({ token: data.token, user: data.user, ...emptyCustomerData() });
        } else {
          set({ token: data.token, user: data.user, orders: [], notices: [], ordersLoading: false, ordersError: false, noticesLoading: false, noticesError: false });
        }
        void get().refreshPrivate();
        return data.user;
      },

      updateProfile: async (nickname, phone, password) => {
        const token = get().token;
        if (!token) throw new Error("请先登录");
        const user = await accountApi.updateProfile(token, { nickname, phone, password });
        if (get().token !== token) throw new Error("登录状态已变化，请重新登录");
        set({ user });
        return user;
      },

      logout: async () => {
        const token = get().token;
        ordersRequestVersion += 1;
        noticesRequestVersion += 1;
        cartSyncVersion += 1;
        favoritesSyncVersion += 1;
        set({ token: "", user: null, ...emptyCustomerData() });
        if (!token) return;
        try {
          await customerAuthApi.logout(token);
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
            return { cart: [...state.cart, { productId, qty: 1, image: product.image }] };
          }
          return {
            cart: state.cart.map((line) =>
              line.productId === productId ? { ...line, qty: nextQty, image: line.image ?? product.image } : line,
            ),
          };
        });
        void pushCart(get);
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
        void pushCart(get);
      },

      confirmReceipt: async (orderId) => {
        const token = get().token;
        if (!token) throw new Error("请先登录");
        const data = await orderApi.confirmReceipt(orderId, token);
        if (get().token !== token) throw new Error("登录状态已变化，请重新登录");
        set((state) => ({ orders: state.orders.map((order) => order.id === orderId ? data : order) }));
        void get().refreshNotices();
      },

      cancelOrder: async (orderId, reason) => {
        const token = get().token;
        if (!token) throw new Error("请先登录");
        const data = await orderApi.cancel(orderId, reason, token);
        if (get().token !== token) throw new Error("登录状态已变化，请重新登录");
        set((state) => ({ orders: state.orders.map((order) => order.id === orderId ? data : order) }));
        void get().refreshCatalog();
        void get().refreshNotices();
      },

      requestReturn: async (orderId, reason) => {
        const token = get().token;
        if (!token) throw new Error("请先登录");
        const data = await orderApi.requestReturn(orderId, reason, token);
        if (get().token !== token) throw new Error("登录状态已变化，请重新登录");
        set((state) => ({ orders: state.orders.map((order) => order.id === orderId ? data : order) }));
        void get().refreshNotices();
      },

      saveAddress: async (address) => {
        const token = get().token;
        if (!token) {
          const id = address.id ?? crypto.randomUUID();
          const next = { ...address, id };
          set((state) => {
            const currentAddresses = state.addresses.length > 0
              ? state.addresses
              : state.address ? [{ ...state.address, id: state.address.id ?? "legacy-default" }] : [];
            const addresses = currentAddresses.some((item) => item.id === id)
              ? currentAddresses.map((item) => item.id === id ? next : item)
              : [...currentAddresses, next];
            const isCurrent = state.address?.id === id || (id === "legacy-default" && state.address?.id == null);
            return { address: !state.address || isCurrent ? next : state.address, addresses };
          });
          return;
        }
        const saved = await accountApi.saveAddress(token, address);
        if (get().token !== token) throw new Error("登录状态已变化，请重新登录");
        set((state) => {
          const addresses = state.addresses.some((item) => item.id === saved.id)
            ? state.addresses.map((item) => (item.id === saved.id ? saved : item))
            : [...state.addresses, saved];
          return { addresses, address: saved.default || !state.address ? saved : state.address };
        });
      },

      selectAddress: (address) => {
        set({ address: { ...address, default: true } });
        const token = get().token;
        if (token && address.id && /^\d+$/.test(address.id)) {
          void accountApi.setDefaultAddress(token, address.id).catch(() => {});
        }
      },

      toggleFavorite: (productId) => {
        set((state) => ({
          favorites: state.favorites.includes(productId)
            ? state.favorites.filter((id) => id !== productId)
            : [productId, ...state.favorites],
        }));
        pushFavorites(get);
      },

      placeOrder: async (contact, productIds, couponId) => {
        const { cart, refreshCatalog, token } = get();
        if (!token) throw new Error("请先登录再下单");
        const selected = productIds && productIds.length > 0 ? new Set(productIds) : null;
        const itemsToOrder = selected ? cart.filter((line) => selected.has(line.productId)) : cart;
        const data = await orderApi.create(
          itemsToOrder.map((line) => ({ productId: line.productId, qty: line.qty })),
          contact,
          token,
          couponId,
        );
        if (get().token !== token) throw new Error("登录状态已变化，请重新确认订单");
        const currentState = get();
        const currentAddress = currentState.address;
        const addressId = currentAddress?.id ?? (currentAddress ? "legacy-default" : crypto.randomUUID());
        const savedAddress = { id: addressId, name: contact.name, phone: contact.phone, address: contact.address };
        const currentAddresses = currentState.addresses.length > 0
          ? currentState.addresses
          : currentAddress ? [{ ...currentAddress, id: addressId }] : [];
        const addresses = currentAddresses.some((item) => item.id === addressId)
          ? currentAddresses.map((item) => item.id === addressId ? savedAddress : item)
          : [...currentAddresses, savedAddress];
        const purchasedQty = new Map(itemsToOrder.map((line) => [line.productId, line.qty]));
        const remainingCart = currentState.cart.flatMap((line) => {
          const qty = line.qty - (purchasedQty.get(line.productId) ?? 0);
          return qty > 0 ? [{ ...line, qty }] : [];
        });
        set({
          orders: [data, ...currentState.orders.filter((order) => order.id !== data.id)],
          cart: remainingCart,
          address: savedAddress,
          addresses,
        });
        void refreshCatalog();
        void pushCart(get);
        if (token) void accountApi.saveAddress(token, savedAddress).then((saved) => {
          if (get().token === token) set({ address: saved });
        }).catch(() => {});
        return data;
      },
    }),
    {
      name: "velnora-shop-store",
      version: 2,
      migrate: (persistedState) => {
        const saved = persistedState as Partial<Pick<ShopState, "locale">>;
        try {
          localStorage.removeItem("velnora-support-sid");
        } catch {
          /* Ignore unavailable browser storage. */
        }
        return {
          catalogPage: 1,
          catalogHasMore: false,
          cart: [],
          orders: [],
          favorites: [],
          address: null,
          addresses: [],
          token: "",
          user: null,
          notices: [],
          ordersLoading: false,
          ordersError: false,
          noticesLoading: false,
          noticesError: false,
          locale: saved.locale ?? initialLocale,
        };
      },
      partialize: (state) => ({
        cart: state.cart,
        orders: state.orders,
        favorites: state.favorites,
        address: state.address,
        addresses: state.addresses,
        token: state.token,
        user: state.user,
        notices: state.notices,
        locale: state.locale,
      }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as Partial<ShopState>),
        catalogPage: 1,
        catalogHasMore: false,
        catalogLoading: false,
        catalogLoadingMore: false,
      }),
    },
  ),
);

function pushCart(get: () => { token: string; cart: CartLine[] }) {
  const token = get().token;
  if (!token) return;
  const version = ++cartSyncVersion;
  cartSyncQueue = cartSyncQueue.catch(() => {}).then(async () => {
    if (version !== cartSyncVersion || get().token !== token) return;
    await accountApi.saveCart(token, get().cart);
  }).catch(() => {});
}

function pushFavorites(get: () => { token: string; favorites: string[] }) {
  const token = get().token;
  if (!token) return;
  const version = ++favoritesSyncVersion;
  favoritesSyncQueue = favoritesSyncQueue.catch(() => {}).then(async () => {
    if (version !== favoritesSyncVersion || get().token !== token) return;
    await accountApi.saveFavorites(token, get().favorites);
  }).catch(() => {});
}

async function pullCommerce(
  get: () => { token: string; cart: CartLine[]; favorites: string[]; addresses: Address[]; address: Address | null },
  set: (partial: Partial<{ cart: CartLine[]; favorites: string[]; addresses: Address[]; address: Address | null }>) => void,
  token: string,
) {
  try {
    const cartVersionAtStart = cartSyncVersion;
    const favoritesVersionAtStart = favoritesSyncVersion;
    const [remoteAddresses, remoteFavorites, remoteCart] = await Promise.all([
      accountApi.addresses(token),
      accountApi.favorites(token),
      accountApi.cart(token),
    ]);
    if (get().token !== token) return;
    let addresses = Array.isArray(remoteAddresses) ? remoteAddresses : [];
    if (addresses.length === 0) {
      const current = get().address;
      const local = get().addresses.length > 0 ? get().addresses : current ? [current] : [];
      for (const item of local) {
        if (get().token !== token) return;
        addresses.push(await accountApi.saveAddress(token, item));
      }
    }
    const favorites = [...new Set([...(Array.isArray(remoteFavorites) ? remoteFavorites : []), ...get().favorites])];
    if (favorites.join("\n") !== (remoteFavorites ?? []).join("\n")) {
      await accountApi.saveFavorites(token, favorites);
      if (get().token !== token) return;
    }
    const cart = mergeCart(get().cart, Array.isArray(remoteCart) ? remoteCart : []);
    if (JSON.stringify(cart) !== JSON.stringify(remoteCart ?? [])) {
      await accountApi.saveCart(token, cart);
      if (get().token !== token) return;
    }
    const latest = get();
    set({
      addresses,
      address: latest.address ?? addresses.find((item) => item.default) ?? addresses[0] ?? null,
      favorites: [...new Set([...favorites, ...latest.favorites])],
      cart: mergeCart(latest.cart, cart),
    });
    if (cartSyncVersion !== cartVersionAtStart) pushCart(get);
    if (favoritesSyncVersion !== favoritesVersionAtStart) pushFavorites(get);
  } catch {
    /* keep this device's copy when the account sync fails */
  }
}

function mergeCart(local: CartLine[], remote: CartLine[]): CartLine[] {
  const qty = new Map<string, number>();
  for (const line of [...remote, ...local]) {
    qty.set(line.productId, Math.max(qty.get(line.productId) ?? 0, line.qty));
  }
  return [...qty.entries()].map(([productId, count]) => ({
    productId,
    qty: count,
    image: [...local, ...remote].find((line) => line.productId === productId)?.image,
  }));
}
