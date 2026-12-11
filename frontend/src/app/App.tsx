import { useEffect } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { useShopStore } from "../stores/useShopStore";
import { AppRoutes } from "./router";

const router = createBrowserRouter([{ path: "*", element: <AppRoutes /> }]);

export function App() {
  const refreshCatalog = useShopStore((state) => state.refreshCatalog);
  const refreshOrders = useShopStore((state) => state.refreshOrders);
  const refreshNotices = useShopStore((state) => state.refreshNotices);
  const refreshPrivate = useShopStore((state) => state.refreshPrivate);
  const refreshMe = useShopStore((state) => state.refreshMe);
  const locale = useShopStore((state) => state.locale);

  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : locale === "vi" ? "vi" : "zh-CN";
  }, [locale]);

  useEffect(() => {
    void refreshMe();
    void refreshPrivate();
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      void refreshCatalog();
      void refreshOrders();
      void refreshNotices();
    };
    sync();
    const timer = window.setInterval(sync, 60000);
    const noticeTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshNotices();
    }, 30000);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(noticeTimer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [refreshCatalog, refreshNotices, refreshOrders, refreshPrivate, refreshMe]);

  return <RouterProvider router={router} />;
}
