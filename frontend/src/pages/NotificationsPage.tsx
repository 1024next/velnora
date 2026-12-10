import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { accountApi } from "../api";
import { Icon } from "../components/Icon";
import { IconButton, Screen } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function NotificationsPage() {
  const navigate = useNavigate();
  const { t, L, locale, count } = useI18n();
  const token = useShopStore((state) => state.token);
  const user = useShopStore((state) => state.user);
  const notices = useShopStore((state) => state.notices);
  const shipNote = useShopStore((state) => state.catalog.shop.shipNote);
  const refreshNotices = useShopStore((state) => state.refreshNotices);

  useEffect(() => {
    void refreshNotices();
  }, [refreshNotices]);

  const items = user
    ? notices.map((notice) => ({
        id: notice.id,
        icon: notice.id.startsWith("order-") ? "package" : "store",
        title: locale === "vi" ? notice.titleVi : locale === "en" ? notice.titleEn : notice.titleZh,
        sub: locale === "vi" ? notice.bodyVi : locale === "en" ? notice.bodyEn : notice.bodyZh,
        to: notice.link || "/shop",
        read: notice.read,
      }))
    : shipNote
      ? [{
          id: "shop-shipping",
          icon: "store",
          title: L("发货说明", "Shipping", "Vận chuyển"),
          sub: shipNote,
          to: "/service-policy",
          read: true,
        }]
      : [];

  const unreadCount = items.filter((item) => !item.read).length;

  async function open(item: (typeof items)[number]) {
    if (token && !item.read) {
      try {
        await accountApi.readNotices(token, { id: item.id });
        void refreshNotices();
      } catch {
        /* still open the linked page */
      }
    }
    navigate(item.to);
  }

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
            onClick={() => {
              if (!token) return;
              void accountApi.readNotices(token, { all: true }).then(() => refreshNotices());
            }}
          >
            {L("清除未读", "Clear unread", "Đánh dấu đã đọc")}
          </button>
        ) : null}
      </header>

      <p className="notice-summary">
        {unreadCount > 0 ? count(unreadCount, "unread") : t("home.noNotifications")}
      </p>

      <div className="glass panel-list notice-list">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`notice-item pressable${item.read ? " is-read" : ""}`}
            onClick={() => void open(item)}
          >
            <span className="notice-icon">
              <Icon name={item.icon} size={17} />
            </span>
            <span className="notice-body">
              <span className="notice-item-title">
                {!item.read ? <span className="notice-dot" aria-hidden="true" /> : null}
                {item.title}
              </span>
              <span className="notice-item-sub">{item.sub}</span>
            </span>
            <Icon name="chevron" size={13} className="chevron" />
          </button>
        ))}
      </div>
    </Screen>
  );
}
