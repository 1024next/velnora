import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, Screen } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function NotificationsPage() {
  const navigate = useNavigate();
  const { locale, t, statusLabel } = useI18n();
  const orders = useShopStore((state) => state.orders);
  const catalog = useShopStore((state) => state.catalog);
  const [readIds, setReadIds] = useState<string[]>([]);

  const notices = [
    ...orders.slice(0, 5).map((order) => ({
      id: `order-${order.id}`,
      icon: "package",
      title:
        locale === "en"
          ? `Order #${order.id} · ${statusLabel(order.status)}`
          : `订单 ${order.id} · ${statusLabel(order.status)}`,
      sub:
        locale === "en"
          ? `${order.items.length} item(s) · ¥${order.total}`
          : `共 ${order.items.length} 件商品 · 合计 ¥${order.total}`,
      to: `/order/${order.id}`,
    })),
    {
      id: "studio-shipping",
      icon: "store",
      title: locale === "en" ? "Studio Shipping Schedule" : "工作室发货说明",
      sub: catalog.shop.shipNote,
      to: "/shop",
    },
    {
      id: "new-season",
      icon: "sparkles",
      title: locale === "en" ? "100 Studio Pieces Now Live" : "全新 100 件工作室现货已上架",
      sub:
        locale === "en"
          ? "Explore incense, ceramic vessels, textiles, and candles."
          : "涵盖线香、器物、织物、烛火四大系列，欢迎选购。",
      to: "/shop",
    },
  ];

  const unreadCount = notices.filter((n) => !readIds.includes(n.id)).length;

  return (
    <Screen tone="quiet" variant="list">
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label={t("common.back")} onClick={() => navigate(-1)} />
          <h1 className="notice-title">{t("home.notifications")}</h1>
        </div>
        {unreadCount > 0 ? (
          <button
            type="button"
            className="notice-clear-btn pressable"
            onClick={() => setReadIds(notices.map((n) => n.id))}
          >
            {locale === "en" ? "Clear unread" : "清除未读"}
          </button>
        ) : null}
      </header>

      <p className="notice-summary">
        {unreadCount > 0
          ? locale === "en"
            ? `${unreadCount} unread`
            : `${unreadCount} 条未读消息`
          : t("home.noNotifications")}
      </p>

      <div className="glass panel-list notice-list">
        {notices.map((item) => {
          const isRead = readIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`notice-item pressable${isRead ? " is-read" : ""}`}
              onClick={() => {
                if (!isRead) setReadIds((prev) => [...prev, item.id]);
                navigate(item.to);
              }}
            >
              <span className="notice-icon">
                <Icon name={item.icon} size={17} />
              </span>
              <span className="notice-body">
                <span className="notice-item-title">
                  {!isRead ? <span className="notice-dot" aria-hidden="true" /> : null}
                  {item.title}
                </span>
                <span className="notice-item-sub">{item.sub}</span>
              </span>
              <Icon name="chevron" size={13} className="chevron" />
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
