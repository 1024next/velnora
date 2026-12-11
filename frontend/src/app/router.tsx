import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { useI18n } from "../lib/i18n";
import { usePageSeo } from "../lib/seo";
import { HomePage } from "../pages/HomePage";

const loadAccountPage = () => import("../pages/AccountPage");
const loadAuthPage = () => import("../pages/AuthPage");
const loadCartPage = () => import("../pages/CartPage");
const loadCheckoutPage = () => import("../pages/CheckoutPage");
const loadNotificationsPage = () => import("../pages/NotificationsPage");
const loadOrdersPage = () => import("../pages/OrdersPage");
const loadProductPage = () => import("../pages/ProductPage");
const loadShopPage = () => import("../pages/ShopPage");
const loadSupportPage = () => import("../pages/SupportPage");
const loadServicePolicyPage = () => import("../pages/ServicePolicyPage");

const preloaded = new Set<string>();

function preloadLoader(key: string, loader: () => Promise<unknown>) {
  if (preloaded.has(key)) return;
  preloaded.add(key);
  void loader().catch(() => {
    preloaded.delete(key);
  });
}

export function preloadRoute(path: string) {
  if (path.startsWith("/product")) preloadLoader("product", loadProductPage);
  else if (path.startsWith("/shop")) preloadLoader("shop", loadShopPage);
  else if (path.startsWith("/cart")) preloadLoader("cart", loadCartPage);
  else if (path.startsWith("/checkout")) preloadLoader("checkout", loadCheckoutPage);
  else if (path.startsWith("/account") || path.startsWith("/favorites") || path.startsWith("/address")) {
    preloadLoader("account", loadAccountPage);
  } else if (path.startsWith("/order")) preloadLoader("orders", loadOrdersPage);
  else if (path.startsWith("/login")) preloadLoader("auth", loadAuthPage);
  else if (path.startsWith("/notifications")) preloadLoader("notifications", loadNotificationsPage);
  else if (path.startsWith("/support")) preloadLoader("support", loadSupportPage);
  else if (path.startsWith("/service-policy")) preloadLoader("service-policy", loadServicePolicyPage);
}

const AccountPage = lazy(() => loadAccountPage().then((m) => ({ default: m.AccountPage })));
const AddressPage = lazy(() => loadAccountPage().then((m) => ({ default: m.AddressPage })));
const FavoritesPage = lazy(() => loadAccountPage().then((m) => ({ default: m.FavoritesPage })));
const AuthPage = lazy(() => loadAuthPage().then((m) => ({ default: m.AuthPage })));
const CartPage = lazy(() => loadCartPage().then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => loadCheckoutPage().then((m) => ({ default: m.CheckoutPage })));
const NotificationsPage = lazy(() => loadNotificationsPage().then((m) => ({ default: m.NotificationsPage })));
const OrderDetailPage = lazy(() => loadOrdersPage().then((m) => ({ default: m.OrderDetailPage })));
const OrdersPage = lazy(() => loadOrdersPage().then((m) => ({ default: m.OrdersPage })));
const ProductPage = lazy(() => loadProductPage().then((m) => ({ default: m.ProductPage })));
const ShopPage = lazy(() => loadShopPage().then((m) => ({ default: m.ShopPage })));
const SupportPage = lazy(() => loadSupportPage().then((m) => ({ default: m.SupportPage })));
const ServicePolicyPage = lazy(() => loadServicePolicyPage().then((m) => ({ default: m.ServicePolicyPage })));

const scrollPositions = new Map<string, number>();
let trackedPathname = window.location.pathname;
let suppressScrollSave = false;

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

function ScrollManager() {
  const { pathname } = useLocation();
  const navType = useNavigationType();

  // Snapshot while the previous page is still on screen. After commit, a shorter
  // page clamps scrollY to 0 and the scroll listener would otherwise overwrite it.
  if (pathname !== trackedPathname) {
    scrollPositions.set(trackedPathname, window.scrollY);
    suppressScrollSave = true;
    trackedPathname = pathname;
  }

  useEffect(() => {
    const onScroll = () => {
      if (suppressScrollSave) return;
      scrollPositions.set(pathname, window.scrollY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  useLayoutEffect(() => {
    const saved = scrollPositions.get(pathname);
    const target = navType === "POP" && saved !== undefined ? saved : 0;
    suppressScrollSave = true;
    let frame = 0;
    const started = performance.now();
    const apply = () => {
      window.scrollTo(0, target);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const reached = target <= 2 || window.scrollY + 2 >= target;
      const waitingForContent = maxScroll + 2 < target;
      if (!reached && (waitingForContent || window.scrollY + 2 < target) && performance.now() - started < 1500) {
        frame = window.requestAnimationFrame(apply);
        return;
      }
      suppressScrollSave = false;
    };
    apply();
    return () => {
      window.cancelAnimationFrame(frame);
      suppressScrollSave = false;
    };
  }, [pathname, navType]);

  return null;
}

function PrivateRouteSeoInner({ pathname }: { pathname: string }) {
  const { locale, L } = useI18n();
  const label = pathname.startsWith("/cart")
    ? L("购物袋", "Cart", "Giỏ hàng")
    : pathname.startsWith("/checkout")
      ? L("结算", "Checkout", "Thanh toán")
      : pathname.startsWith("/order")
        ? L("订单", "Orders", "Đơn hàng")
        : pathname.startsWith("/login")
          ? L("登录", "Sign In", "Đăng nhập")
          : pathname.startsWith("/support")
            ? L("在线客服", "Support", "Hỗ trợ")
            : pathname.startsWith("/service-policy")
              ? L("配送与售后", "Shipping & Returns", "Vận chuyển & hậu mãi")
            : L("个人中心", "Account", "Tài khoản");

  usePageSeo({
    title: `${label} — Velnora`,
    noindex: true,
    locale,
  });

  return null;
}

function PrivateRouteSeo() {
  const { pathname } = useLocation();
  const isPublic = pathname === "/" || pathname.startsWith("/shop") || pathname.startsWith("/product/");
  if (isPublic) return null;
  return <PrivateRouteSeoInner pathname={pathname} />;
}

export function AppRoutes() {
  const { L } = useI18n();
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const isShop = pathname === "/shop";
  const [mountedHome, setMountedHome] = useState(isHome);
  const [mountedShop, setMountedShop] = useState(isShop);

  useEffect(() => {
    if (isHome) setMountedHome(true);
    if (isShop) setMountedShop(true);
  }, [isHome, isShop]);

  useEffect(() => {
    const schedule = (fn: () => void, delay: number) => {
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(fn, { timeout: delay });
        return () => window.cancelIdleCallback(id);
      }
      const id = window.setTimeout(fn, delay);
      return () => window.clearTimeout(id);
    };

    const cancelCore = schedule(() => {
      preloadRoute("/shop");
      preloadRoute("/product");
      preloadRoute("/cart");
      preloadRoute("/account");
    }, 1000);

    const cancelSecondary = schedule(() => {
      preloadRoute("/checkout");
      preloadRoute("/orders");
      preloadRoute("/login");
      preloadRoute("/notifications");
      preloadRoute("/support");
      preloadRoute("/service-policy");
    }, 3000);

    return () => {
      cancelCore();
      cancelSecondary();
    };
  }, []);

  return (
    <>
      <ScrollManager />
      <PrivateRouteSeo />
      <Suspense
        fallback={
          <div className="route-loading" role="status">
            {L("正在打开…", "Loading…", "Đang mở…")}
          </div>
        }
      >
        {mountedHome ? (
          <div style={{ display: isHome ? "block" : "none" }} aria-hidden={!isHome}>
            <HomePage />
          </div>
        ) : null}
        {mountedShop ? (
          <div style={{ display: isShop ? "block" : "none" }} aria-hidden={!isShop}>
            <ShopPage />
          </div>
        ) : null}
        <Routes>
          <Route path="/" element={null} />
          <Route path="/shop" element={null} />
          <Route path="/shop/incense" element={<Navigate to="/shop/scent" replace />} />
          <Route path="/shop/vessel" element={<Navigate to="/shop/tableware" replace />} />
          <Route path="/shop/candle" element={<Navigate to="/shop/scent" replace />} />
          <Route path="/shop/light" element={<Navigate to="/shop/scent" replace />} />
          <Route path="/shop/:category" element={<ShopPage />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/service-policy" element={<ServicePolicyPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/order/:id" element={<OrderDetailPage />} />
          <Route path="/address" element={<AddressPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
