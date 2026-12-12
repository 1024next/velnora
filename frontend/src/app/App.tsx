import { useEffect, useRef } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { useShopStore } from "../stores/useShopStore";
import { AppRoutes } from "./router";

const router = createBrowserRouter([{ path: "*", element: <AppRoutes /> }]);

export function App() {
  const refreshCatalog = useShopStore((state) => state.refreshCatalog);
  const refreshPrivate = useShopStore((state) => state.refreshPrivate);
  const refreshMe = useShopStore((state) => state.refreshMe);
  const locale = useShopStore((state) => state.locale);
  const lastCatalogSync = useRef(0);

  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : locale === "vi" ? "vi" : "zh-CN";
  }, [locale]);

  useEffect(() => {
    lastCatalogSync.current = Date.now();
    const sync = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastCatalogSync.current < 5 * 60_000) return;
      lastCatalogSync.current = Date.now();
      void refreshCatalog();
    };
    void refreshCatalog();

    // Private account data is not needed to render the storefront. Hydrate it
    // after the first paint, then let pages refresh their own data on entry.
    const defer = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback.bind(window)
      : (callback: IdleRequestCallback) => window.setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 0 } as IdleDeadline), 1800);
    const cancelDefer = typeof window.cancelIdleCallback === "function"
      ? window.cancelIdleCallback.bind(window)
      : window.clearTimeout.bind(window);
    const privateSync = defer(() => {
      void refreshMe().then(() => {
        if (useShopStore.getState().token) void refreshPrivate();
      });
    }, { timeout: 2500 });
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelDefer(privateSync);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [refreshCatalog, refreshPrivate, refreshMe]);

  return <RouterProvider router={router} />;
}
