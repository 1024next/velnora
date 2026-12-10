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
      void refreshCatalog();
      void refreshOrders();
    };
    sync();
    const timer = window.setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [refreshCatalog, refreshOrders, refreshMe]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
