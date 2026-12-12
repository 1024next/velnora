import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { VelnoraMark } from "../components/Logo";
import { Field, Row, Screen, Sheet, TabBar } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { PwaInstallRow } from "../components/PwaInstallRow";
import { couponApi } from "../api";
import type { UserCoupon } from "../types/shop";


function maskPhone(phone: string) {
  if (phone.length >= 7) {
    return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
  }
  return phone;
}

export function AccountPage() {
  const navigate = useNavigate();
  const { locale, setLocale, t } = useI18n();
  const orders = useShopStore((state) => state.orders);
  const favorites = useShopStore((state) => state.favorites);
  const notices = useShopStore((state) => state.notices);
  const catalog = useShopStore((state) => state.catalog);
  const user = useShopStore((state) => state.user);
  const token = useShopStore((state) => state.token);
  const logout = useShopStore((state) => state.logout);
  const updateProfile = useShopStore((state) => state.updateProfile);
  const [studio, setStudio] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profilePassword, setProfilePassword] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [accountSheet, setAccountSheet] = useState(false);
  const [langSheet, setLangSheet] = useState(false);
  const [coupons, setCoupons] = useState<UserCoupon[]>([]);
  const [couponLoadFailed, setCouponLoadFailed] = useState(false);

  useEffect(() => {
    if (!token) {
      setCoupons([]);
      setCouponLoadFailed(false);
      return;
    }
    const controller = new AbortController();
    setCoupons([]);
    setCouponLoadFailed(false);
    void couponApi.mine(token, controller.signal).then((items) => {
      if (!controller.signal.aborted) setCoupons(items);
    }).catch(() => {
      if (!controller.signal.aborted) setCouponLoadFailed(true);
    });
    return () => controller.abort();
  }, [token]);

  const pending = orders.filter((order) => order.status === "pending");
  const done = orders.filter((order) => order.status === "done" || order.status === "shipped");
  const nextOrder = pending[0];
  const languageValue = locale === "zh" ? "中文" : locale === "en" ? "EN" : "VI";
  const unreadCount=notices.filter((notice)=>!notice.read).length;

  return (
    <Screen tone="quiet" variant="list" pcWidth="medium" dock={<TabBar current="account" />}>
      <div className="account-page">
        <button
          type="button"
          className="glass account-profile"
          onClick={() => {
            if (!user) {
              navigate("/login", { state: { from: "/account" } });
              return;
            }
            setProfileName(user.nickname);
            setProfilePhone(user.phone);
            setProfilePassword("");
            setProfileError("");
            setAccountSheet(true);
          }}
        >
          <VelnoraMark size={36} />
          <span className="account-profile-copy">
            <span className="account-profile-title">{user ? user.nickname : t("account.loginTitle")}</span>
            {user ? <span className="account-profile-meta">{maskPhone(user.phone)}</span> : null}
          </span>
          <Icon name="chevron" size={16} className="chevron" />
        </button>
        <div className="account-stats">
          <button type="button" className="glass account-stat" onClick={() => navigate("/orders")}>
            <span className="account-stat-num">{pending.length}</span>
            <span className="account-stat-label">{t("account.pending")}</span>
          </button>
          <button type="button" className="glass account-stat" onClick={() => navigate("/orders")}>
            <span className="account-stat-num">{done.length}</span>
            <span className="account-stat-label">{t("account.shipped")}</span>
          </button>
        </div>
        {nextOrder ? (
          <button type="button" className="glass account-link" onClick={() => navigate(`/order/${nextOrder.id}`)}>
            <Icon name="package" size={18} />
            <span>{t("account.pending")}</span>
            <em>{nextOrder.id}</em>
            <Icon name="chevron" size={14} className="chevron" />
          </button>
        ) : null}
        <PwaInstallRow />
        <section className="glass account-coupon-module">
          <button type="button" className="account-coupon-heading" onClick={() => navigate("/coupons")}>
            <span className="account-coupon-title"><Icon name="ticket" size={19} />{t("account.coupons")}</span>
            <span className="account-coupon-count">{coupons.length > 0 ? t("account.couponCount", { count: coupons.length }) : t("account.couponView")}</span>
            <Icon name="chevron" size={15} className="chevron" />
          </button>
          {coupons.length > 0 ? (
            <button type="button" className="account-coupon-preview" onClick={() => navigate("/coupons")}>
              <strong>¥{coupons[0].discountAmount}</strong>
              <span><b>{t("account.couponDiscount")}</b><small>{t("campaign.minimumSpend", { amount: coupons[0].minimumSpend })}</small></span>
              <em>{t("account.couponUse")}</em>
            </button>
          ) : (
            <button type="button" className="account-coupon-empty" onClick={() => navigate("/coupons")}>
              <span>{couponLoadFailed ? t("account.couponLoadFailed") : token ? t("account.couponEmpty") : t("account.couponGuest")}</span>
              <b>{token ? t("account.couponBrowse") : t("account.couponRegister")}</b>
            </button>
          )}
        </section>
        <div className="glass panel-list account-menu">
          <Row icon="bell" title={t("home.notifications")} value={unreadCount>0?String(unreadCount):undefined} chevron onClick={()=>navigate("/notifications")} animated={false}/>
          <Row
            icon="package"
            title={t("account.myOrders")}
            value={orders.length > 0 ? String(orders.length) : undefined}
            chevron
            onClick={() => navigate("/orders")}
            animated={false}
          />
          <Row
            icon="lock"
            title={t("account.copy.accountSecurity")}
            sub={t("account.copy.managePhoneAndPassword")}
            chevron
            onClick={() => {
              if (!user) { navigate("/login", { state: { from: "/account" } }); return; }
              setProfileName(user.nickname); setProfilePhone(user.phone); setProfilePassword(""); setProfileError(""); setAccountSheet(true);
            }}
            animated={false}
          />
          <Row
            icon="mapPin"
            title={t("account.address")}
            chevron
            onClick={() => navigate("/address")}
            animated={false}
          />
          <Row
            icon="heart"
            title={t("account.myFavorites")}
            value={favorites.length > 0 ? String(favorites.length) : undefined}
            chevron
            onClick={() => navigate("/favorites")}
            animated={false}
          />
          <Row
            icon="globe"
            title={t("account.language")}
            value={languageValue}
            chevron
            onClick={() => setLangSheet(true)}
            animated={false}
          />
          <Row
            icon="store"
            title={t("account.storeInfo")}
            chevron
            onClick={() => setStudio(true)}
            animated={false}
          />
          <Row
            icon="package"
            title={t("account.copy.shippingReturns")}
            chevron
            onClick={() => navigate("/service-policy")}
            animated={false}
          />
        </div>
      </div>
      {langSheet ? (
        <Sheet title={t("account.language")} onClose={() => setLangSheet(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">Language</p>
            <p className="statement">{t("account.language")}</p>
          </div>
          <div className="glass panel-list">
            <Row
              icon={locale === "zh" ? "check" : "globe"}
              title="简体中文"
              sub="Chinese (Simplified)"
              current={locale === "zh"}
              onClick={() => {
                setLocale("zh");
                setLangSheet(false);
              }}
              animated={false}
            />
            <Row
              icon={locale === "en" ? "check" : "globe"}
              title="English"
              sub="English"
              current={locale === "en"}
              onClick={() => {
                setLocale("en");
                setLangSheet(false);
              }}
              animated={false}
            />
            <Row
              icon={locale === "vi" ? "check" : "globe"}
              title="Tiếng Việt"
              sub="Vietnamese"
              current={locale === "vi"}
              onClick={() => {
                setLocale("vi");
                setLangSheet(false);
              }}
              animated={false}
            />
          </div>
        </Sheet>
      ) : null}
      {accountSheet && user ? (
        <Sheet className="account-edit-sheet" title={t("account.currentAccount")} onClose={() => setAccountSheet(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">{t("account.currentAccount")}</p>
            <p className="statement">{user.nickname}</p>
            <p className="note">{maskPhone(user.phone)}</p>
          </div>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (!profileName.trim() || profilePhone.trim().length < 6) {
                setProfileError(t("account.copy.enterANicknameAndPhone"));
                return;
              }
              if (profilePassword && profilePassword.length < 6) {
                setProfileError(t("account.copy.passwordMustBeAtLeast"));
                return;
              }
              setProfileSaving(true);
              void updateProfile(profileName.trim(), profilePhone.trim(), profilePassword)
                .then(() => {
                  setProfilePassword("");
                  setProfileError("");
                })
                .catch((cause: unknown) => {
                  setProfileError(cause instanceof Error ? cause.message : t("account.copy.saveFailed"));
                })
                .finally(() => setProfileSaving(false));
            }}
          >
            <Field label={t("account.copy.nickname")} value={profileName} onChange={setProfileName} />
            <Field label={t("auth.phone")} value={profilePhone} onChange={setProfilePhone} inputMode="tel" />
            <Field
              label={t("account.copy.newPassword")}
              value={profilePassword}
              onChange={setProfilePassword}
              type="password"
              placeholder={t("account.copy.leaveBlankToKeepIt")}
            />
            {profileError ? <p className="form-error">{profileError}</p> : null}
            <button type="submit" className="primary pressable" disabled={profileSaving}>
              {t("account.copy.saveProfile")}
            </button>
          </form>
          <button
            type="button"
            className="primary pressable"
            onClick={() => {
              void logout();
              setAccountSheet(false);
            }}
          >
            {t("account.logout")}
          </button>
        </Sheet>
      ) : null}
      {studio ? (
        <Sheet title={t("account.storeInfo")} onClose={() => setStudio(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">{catalog.shop.name}</p>
            <p className="statement">
              {t("account.copy.globalOfficialStore")}
            </p>
            <p className="note">
              {t("account.copy.multiLanguageMultiCurrencyStorefront")}
            </p>
          </div>
          <div className="glass panel-list">
            <Row
              icon="store"
              title={t("account.hours")}
              sub={t("account.copy.247OnlineSupport09")}
              current
            />
            <Row
              icon="package"
              title={t("account.shipping")}
              sub={t("account.copy.dispatchedIn2448hWith")}
            />
          </div>
        </Sheet>
      ) : null}
    </Screen>
  );
}
