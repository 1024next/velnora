import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Screen } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function NotificationsPage() {
  const navigate = useNavigate();
  const { t, locale, count } = useI18n();
  const token = useShopStore((state) => state.token);
  const user = useShopStore((state) => state.user);
  const notices = useShopStore((state) => state.notices);
  const shipNote = useShopStore((state) => state.catalog.shop.shipNote);
  const refreshNotices = useShopStore((state) => state.refreshNotices);
  const markNoticeRead = useShopStore((state) => state.markNoticeRead);
  const markAllNoticesRead = useShopStore((state) => state.markAllNoticesRead);
  const loading = useShopStore((state) => state.noticesLoading);
  const failed = useShopStore((state) => state.noticesError);
  const [filter,setFilter]=useState<"all"|"unread"|"read">("all");
  const [marking,setMarking]=useState(false);
  const [actionError,setActionError]=useState("");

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
          title: t("notifications.copy.shipping"),
          sub: shipNote,
          to: "/service-policy",
          read: true,
        }]
      : [];

  const unreadCount = items.filter((item) => !item.read).length;

  async function open(item: (typeof items)[number]) {
    if (token && !item.read) {
      try {
        await markNoticeRead(item.id);
      } catch {
        setActionError(t("notifications.copy.openedTheNoticeButIts"));
      }
    }
    navigate(item.to);
  }

  const visibleItems=items.filter((item)=>filter==="all"||(filter==="unread"?!item.read:item.read));

  async function markAll() { if(!token)return;setMarking(true);setActionError("");try{await markAllNoticesRead()}catch{setActionError(t("notifications.copy.couldNotMarkNoticesAs"));}finally{setMarking(false)} }

  return (
    <Screen tone="quiet" variant="list" pcWidth="medium">
      <StickyPageHeader
        title={t("home.notifications")}
        onBack={() => navigate(-1)}
        backLabel={t("common.back")}
        tone="quiet"
        right={unreadCount > 0 ? (
          <button
            type="button"
            className="notice-clear-btn pressable"
            disabled={marking}
            onClick={() => void markAll()}
          >
            {marking?t("notifications.copy.saving"):t("notifications.copy.markAllRead")}
          </button>
        ) : undefined}
      />

      <p className="notice-summary">
        {unreadCount > 0 ? count(unreadCount, "unread") : t("home.noNotifications")}
      </p>

      {user ? <div className="notice-filter-row" role="tablist" aria-label={t("notifications.copy.filterNotifications")}>
        {(["all","unread","read"] as const).map((key)=><button type="button" role="tab" aria-selected={filter===key} className={filter===key?"notice-filter active":"notice-filter"} onClick={()=>setFilter(key)} key={key}>{key==="all"?t("notifications.copy.all"):key==="unread"?t("notifications.copy.unread"):t("notifications.copy.read")}</button>)}
      </div>:null}

      {failed ? <div className="state-card" role="alert"><p>{t("notifications.copy.notificationsFailedToLoadCached")}</p><button type="button" className="secondary" onClick={()=>void refreshNotices()}>{t("notifications.copy.retry")}</button></div>:null}
      {actionError?<p className="form-error" role="alert">{actionError}</p>:null}
      {loading&&notices.length===0?<p className="note" role="status">{t("notifications.copy.loadingNotifications")}</p>:null}

      <div className="glass panel-list notice-list">
        {visibleItems.map((item) => (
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
      {!loading&&!failed&&visibleItems.length===0?<div className="state-card"><p>{user?(filter==="unread"?t("notifications.copy.noUnreadNotifications"):filter==="read"?t("notifications.copy.noReadNotifications"):t("notifications.copy.noNotificationsYet")):t("notifications.copy.signInToSeeOrder")}</p>{!user?<button type="button" className="primary" onClick={()=>navigate("/login",{state:{from:"/notifications"}})}>{t("notifications.copy.signIn")}</button>:<button type="button" className="secondary" onClick={()=>navigate("/shop")}>{t("common.goShop")}</button>}</div>:null}
    </Screen>
  );
}
