import { useEffect } from "react";
import { BrowserRouter } from "react-router-dom";
import { useShopStore } from "../stores/useShopStore";
import { AppRoutes } from "./router";

export function App() {
  const refreshCatalog = useShopStore((state) => state.refreshCatalog);
  const refreshOrders = useShopStore((state) => state.refreshOrders);
  const refreshMe = useShopStore((state) => state.refreshMe);
  const locale = useShopStore((state) => state.locale);

  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : locale === "vi" ? "vi" : "zh-CN";
  }, [locale]);

  useEffect(() => {
    void refreshMe();
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      void refreshCatalog();
      void refreshOrders();
    };
    sync();
    const timer = window.setInterval(sync, 60000);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [refreshCatalog, refreshOrders, refreshMe]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
