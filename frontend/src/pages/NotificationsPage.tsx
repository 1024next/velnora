import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, Screen } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function NotificationsPage() {
  const navigate = useNavigate();
  const { t, L, formatPrice, count, statusLabel } = useI18n();
  const orders = useShopStore((state) => state.orders);
  const catalog = useShopStore((state) => state.catalog);
  const [readIds, setReadIds] = useState<string[]>([]);

  const notices = [
    ...orders.slice(0, 5).map((order) => ({
      id: `order-${order.id}`,
      icon: "package",
      title: L(
        `订单 ${order.id} · ${statusLabel(order.status)}`,
        `Order #${order.id} · ${statusLabel(order.status)}`,
        `Đơn #${order.id} · ${statusLabel(order.status)}`,
      ),
      sub: L(
        `共 ${count(order.items.length, "item")} · 合计 ${formatPrice(order.total)}`,
        `${count(order.items.length, "item")} · ${formatPrice(order.total)}`,
        `${count(order.items.length, "item")} · Tổng ${formatPrice(order.total)}`,
      ),
      to: `/order/${order.id}`,
    })),
    {
      id: "studio-shipping",
      icon: "store",
      title: L("工作室发货说明", "Studio Shipping Schedule", "Lịch giao hàng của xưởng"),
      sub: catalog.shop.shipNote,
      to: "/shop",
    },
    {
      id: "new-season",
      icon: "sparkles",
      title: L("全新 100 件工作室现货已上架", "100 Studio Pieces Now Live", "100 sản phẩm thủ công mới đã lên kệ"),
      sub: L(
        "涵盖香品与艾草、茶与饮、器物、织物与家居四大分类，欢迎选购。",
        "Explore fragrance, tea and drinks, objects, textiles, and home goods.",
        "Khám phá hương thơm, trà, đồ dùng, vải vóc và gia dụng.",
      ),
      to: "/shop",
    },
  ];

  const unreadCount = notices.filter((n) => !readIds.includes(n.id)).length;

  return (
    <Screen tone="quiet" variant="list" pcWidth="medium">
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
            {L("清除未读", "Clear unread", "Đánh dấu đã đọc")}
          </button>
        ) : null}
      </header>

      <p className="notice-summary">
        {unreadCount > 0
          ? count(unreadCount, "unread")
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
