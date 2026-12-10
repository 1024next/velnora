import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { useI18n } from "../lib/i18n";
import { usePageSeo } from "../lib/seo";
import { HomePage } from "../pages/HomePage";

const AccountPage = lazy(() => import("../pages/AccountPage").then((m) => ({ default: m.AccountPage })));
const AddressPage = lazy(() => import("../pages/AccountPage").then((m) => ({ default: m.AddressPage })));
const FavoritesPage = lazy(() => import("../pages/AccountPage").then((m) => ({ default: m.FavoritesPage })));
const AuthPage = lazy(() => import("../pages/AuthPage").then((m) => ({ default: m.AuthPage })));
const CartPage = lazy(() => import("../pages/CartPage").then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import("../pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage })));
const NotificationsPage = lazy(() => import("../pages/NotificationsPage").then((m) => ({ default: m.NotificationsPage })));
const OrderDetailPage = lazy(() => import("../pages/OrdersPage").then((m) => ({ default: m.OrderDetailPage })));
const OrdersPage = lazy(() => import("../pages/OrdersPage").then((m) => ({ default: m.OrdersPage })));
const ProductPage = lazy(() => import("../pages/ProductPage").then((m) => ({ default: m.ProductPage })));
const ShopPage = lazy(() => import("../pages/ShopPage").then((m) => ({ default: m.ShopPage })));
const SupportPage = lazy(() => import("../pages/SupportPage").then((m) => ({ default: m.SupportPage })));
const ServicePolicyPage = lazy(() => import("../pages/ServicePolicyPage").then((m) => ({ default: m.ServicePolicyPage })));

const scrollPositions = new Map<string, number>();

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

function ScrollManager() {
  const { pathname } = useLocation();
  const navType = useNavigationType();

  useEffect(() => {
    const onScroll = () => {
      scrollPositions.set(pathname, window.scrollY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scrollPositions.set(pathname, window.scrollY);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  useLayoutEffect(() => {
    // A document reload starts a fresh app session and should always begin at the top.
    const isDocumentEntry = performance.getEntriesByType("navigation").some(
      (entry) => (entry as PerformanceNavigationTiming).type === "reload",
    );
    if (isDocumentEntry) {
      scrollPositions.clear();
      window.scrollTo(0, 0);
      return;
    }

    if (navType === "POP") {
      const saved = scrollPositions.get(pathname);
      if (saved !== undefined) {
        let firstFrame = 0;
        let secondFrame = 0;
        firstFrame = window.requestAnimationFrame(() => {
          window.scrollTo(0, saved);
          secondFrame = window.requestAnimationFrame(() => window.scrollTo(0, saved));
        });
        return () => {
          window.cancelAnimationFrame(firstFrame);
          window.cancelAnimationFrame(secondFrame);
        };
      }
    }
    window.scrollTo(0, 0);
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
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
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
