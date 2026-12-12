import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Navigate, Route, Routes, ScrollRestoration, useLocation, useNavigate, type Location } from "react-router-dom";
import { useI18n } from "../lib/i18n";
import { usePageSeo } from "../lib/seo";
import { HomePage } from "../pages/HomePage";
import { ProductPage } from "../pages/ProductPage";

const loadAccountPage = () => import("../pages/AccountPage");
const loadAddressPage = () => import("../pages/AddressPage");
const loadFavoritesPage = () => import("../pages/FavoritesPage");
const loadAuthPage = () => import("../pages/AuthPage");
const loadCartPage = () => import("../pages/CartPage");
const loadCouponsPage = () => import("../pages/CouponsPage");
const loadCheckoutPage = () => import("../pages/CheckoutPage");
const loadNotificationsPage = () => import("../pages/NotificationsPage");
const loadOrdersPage = () => import("../pages/OrdersPage");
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
  if (path.startsWith("/shop")) preloadLoader("shop", loadShopPage);
  else if (path.startsWith("/cart")) preloadLoader("cart", loadCartPage);
  else if (path.startsWith("/coupons")) preloadLoader("coupons", loadCouponsPage);
  else if (path.startsWith("/checkout")) preloadLoader("checkout", loadCheckoutPage);
  else if (path.startsWith("/account")) {
    preloadLoader("account", loadAccountPage);
  } else if (path.startsWith("/favorites")) {
    preloadLoader("favorites", loadFavoritesPage);
  } else if (path.startsWith("/address")) {
    preloadLoader("address", loadAddressPage);
  } else if (path.startsWith("/order")) preloadLoader("orders", loadOrdersPage);
  else if (path.startsWith("/login") || path.startsWith("/register")) preloadLoader("auth", loadAuthPage);
  else if (path.startsWith("/notifications")) preloadLoader("notifications", loadNotificationsPage);
  else if (path.startsWith("/support")) preloadLoader("support", loadSupportPage);
  else if (path.startsWith("/service-policy")) preloadLoader("service-policy", loadServicePolicyPage);
}

const AccountPage = lazy(() => loadAccountPage().then((m) => ({ default: m.AccountPage })));
const AddressPage = lazy(() => loadAddressPage().then((m) => ({ default: m.AddressPage })));
const FavoritesPage = lazy(() => loadFavoritesPage().then((m) => ({ default: m.FavoritesPage })));
const AuthPage = lazy(() => loadAuthPage().then((m) => ({ default: m.AuthPage })));
const CartPage = lazy(() => loadCartPage().then((m) => ({ default: m.CartPage })));
const CouponsPage = lazy(() => loadCouponsPage().then((m) => ({ default: m.CouponsPage })));
const CheckoutPage = lazy(() => loadCheckoutPage().then((m) => ({ default: m.CheckoutPage })));
const NotificationsPage = lazy(() => loadNotificationsPage().then((m) => ({ default: m.NotificationsPage })));
const OrderDetailPage = lazy(() => loadOrdersPage().then((m) => ({ default: m.OrderDetailPage })));
const OrdersPage = lazy(() => loadOrdersPage().then((m) => ({ default: m.OrdersPage })));
const ShopPage = lazy(() => loadShopPage().then((m) => ({ default: m.ShopPage })));
const SupportPage = lazy(() => loadSupportPage().then((m) => ({ default: m.SupportPage })));
const ServicePolicyPage = lazy(() => loadServicePolicyPage().then((m) => ({ default: m.ServicePolicyPage })));

function ProductOverlayPage() {
  const navigate = useNavigate();
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);

  useEffect(() => {
    document.body.classList.add("product-overlay-open");
    return () => document.body.classList.remove("product-overlay-open");
  }, []);

  function closeOverlay() {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280;
    window.setTimeout(() => navigate(-1), delay);
  }

  return (
    <div className={`product-overlay${closing ? " is-closing" : ""}`} role="dialog" aria-modal="true" aria-label="Product details">
      <ProductPage onClose={closeOverlay} />
    </div>
  );
}

// Keep history-entry restoration within this app load. A full refresh starts at the top.
const scrollStorageKey = `velnora-scroll-${Date.now()}`;

function PrivateRouteSeoInner({ pathname }: { pathname: string }) {
  const { locale, t } = useI18n();
  const label = pathname.startsWith("/cart")
    ? t("router.copy.cart")
    : pathname.startsWith("/checkout")
      ? t("router.copy.checkout")
      : pathname.startsWith("/order")
        ? t("router.copy.orders")
        : pathname.startsWith("/login") || pathname.startsWith("/register")
          ? t("router.copy.signIn")
          : pathname.startsWith("/support")
            ? t("router.copy.support")
            : pathname.startsWith("/service-policy")
              ? t("router.copy.shippingReturns")
            : t("router.copy.account");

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
  const { t } = useI18n();
  const location = useLocation();
  const routeState = location.state as { backgroundLocation?: Location } | null;
  const backgroundLocation = routeState?.backgroundLocation;
  const pageLocation = backgroundLocation ?? location;
  const { pathname } = pageLocation;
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
      <ScrollRestoration
        getKey={(activeLocation) => {
          const state = activeLocation.state as { backgroundLocation?: Location } | null;
          return state?.backgroundLocation?.key ?? activeLocation.key;
        }}
        storageKey={scrollStorageKey}
      />
      <PrivateRouteSeo />
      <Suspense
        fallback={
          <div className="route-loading" role="status">
            {t("router.copy.loading")}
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
        <Routes location={pageLocation}>
          <Route path="/" element={null} />
          <Route path="/shop" element={null} />
          <Route path="/shop/incense" element={<Navigate to="/shop/scent" replace />} />
          <Route path="/shop/vessel" element={<Navigate to="/shop/tableware" replace />} />
          <Route path="/shop/candle" element={<Navigate to="/shop/scent" replace />} />
          <Route path="/shop/light" element={<Navigate to="/shop/scent" replace />} />
          <Route path="/shop/:category" element={<ShopPage />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
      <Route path="/coupons" element={<CouponsPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/register" element={<AuthPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/service-policy" element={<ServicePolicyPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/order/:id" element={<OrderDetailPage />} />
          <Route path="/address" element={<AddressPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        {backgroundLocation ? (
          <Routes location={location}>
            <Route path="/product/:id" element={<ProductOverlayPage />} />
          </Routes>
        ) : null}
      </Suspense>
    </>
  );
}
