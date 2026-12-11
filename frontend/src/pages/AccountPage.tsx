import { lazy, Suspense, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { Icon } from "../components/Icon";
import { VelnoraMark } from "../components/Logo";
import { Field, PrimaryDock, Row, Screen, Sheet, TabBar } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { formatYuan, iconFor } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { PwaInstallRow } from "../components/PwaInstallRow";
import { useProductNavigation } from "../lib/productNavigation";

const AddressMapPicker = lazy(() => import("../components/AddressMapPicker").then((module) => ({
  default: module.AddressMapPicker,
})));

function maskPhone(phone: string) {
  if (phone.length >= 7) {
    return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
  }
  return phone;
}

export function AccountPage() {
  const navigate = useNavigate();
  const { locale, setLocale, t, L } = useI18n();
  const orders = useShopStore((state) => state.orders);
  const favorites = useShopStore((state) => state.favorites);
  const catalog = useShopStore((state) => state.catalog);
  const user = useShopStore((state) => state.user);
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

  const pending = orders.filter((order) => order.status === "pending");
  const done = orders.filter((order) => order.status === "done" || order.status === "shipped");
  const nextOrder = pending[0];
  const languageValue = locale === "zh" ? "中文" : locale === "en" ? "EN" : "VI";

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
        <div className="glass panel-list account-menu">
          <Row
            icon="package"
            title={t("account.myOrders")}
            value={orders.length > 0 ? String(orders.length) : undefined}
            chevron
            onClick={() => navigate("/orders")}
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
            title={L("配送与售后", "Shipping & Returns", "Vận chuyển & hậu mãi")}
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
        <Sheet title={t("account.currentAccount")} onClose={() => setAccountSheet(false)}>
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
                setProfileError(L("请填写昵称和手机号", "Enter a nickname and phone number", "Nhập biệt danh và số điện thoại"));
                return;
              }
              if (profilePassword && profilePassword.length < 6) {
                setProfileError(L("密码至少 6 位", "Password must be at least 6 characters", "Mật khẩu cần ít nhất 6 ký tự"));
                return;
              }
              setProfileSaving(true);
              void updateProfile(profileName.trim(), profilePhone.trim(), profilePassword)
                .then(() => {
                  setProfilePassword("");
                  setProfileError("");
                })
                .catch((cause: unknown) => {
                  setProfileError(cause instanceof Error ? cause.message : L("保存失败", "Save failed", "Lưu không thành công"));
                })
                .finally(() => setProfileSaving(false));
            }}
          >
            <Field label={L("昵称", "Nickname", "Biệt danh")} value={profileName} onChange={setProfileName} />
            <Field label={t("auth.phone")} value={profilePhone} onChange={setProfilePhone} inputMode="tel" />
            <Field
              label={L("新密码", "New password", "Mật khẩu mới")}
              value={profilePassword}
              onChange={setProfilePassword}
              type="password"
              placeholder={L("留空则不修改", "Leave blank to keep it", "Để trống nếu không đổi")}
            />
            {profileError ? <p className="form-error">{profileError}</p> : null}
            <button type="submit" className="primary pressable" disabled={profileSaving}>
              {L("保存资料", "Save profile", "Lưu hồ sơ")}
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
              {L("全球直营独立站", "Global Official Store", "Cửa hàng chính hãng toàn cầu")}
            </p>
            <p className="note">
              {L(
                "支持多语言与多币种结算，面向全球直发",
                "Multi-language & multi-currency storefront with global fulfillment",
                "Hỗ trợ đa ngôn ngữ, đa tiền tệ và giao hàng quốc tế",
              )}
            </p>
          </div>
          <div className="glass panel-list">
            <Row
              icon="store"
              title={t("account.hours")}
              sub={L("全天候在线接单 · 客服 09:00–22:00", "24/7 Online · Support 09:00–22:00", "Đặt hàng 24/7 · Hỗ trợ 09:00–22:00")}
              current
            />
            <Row
              icon="package"
              title={t("account.shipping")}
              sub={L("24–48 小时内发出，支持国际物流追踪", "Dispatched in 24–48h with global tracking", "Gửi hàng trong 24–48 giờ, có mã vận đơn quốc tế")}
            />
          </div>
        </Sheet>
      ) : null}
    </Screen>
  );
}

export function FavoritesPage() {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const { t, L, productText } = useI18n();
  const favorites = useShopStore((state) => state.favorites);
  const products = useShopStore((state) => state.catalog.products);
  const items = favorites
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <Screen
      tone="quiet"
      variant="list"
      dock={items.length === 0 ? <PrimaryDock label={t("common.goShop")} onClick={() => navigate("/shop")} /> : undefined}
    >
      <StickyPageHeader title={t("account.myFavorites")} onBack={() => navigate("/account")} backLabel={t("common.back")} tone="quiet" />
      {items.length === 0 ? (
        <p className="note">{t("account.favEmpty")}</p>
      ) : (
        <div className="glass panel-list">
          {items.map((product) => (
            <Row
              key={product.id}
              icon={iconFor(product.category)}
              image={product.image}
              title={productText(product, "name")}
              sub={`${productText(product, "summary")} · ${L(`剩 ${product.stock}`, `${product.stock} left`, `Còn ${product.stock}`)}`}
              value={formatYuan(product.price)}
              muted={product.stock <= 0}
              chevron
              onClick={() => openProduct(product.id)}
              animated={false}
            />
          ))}
        </div>
      )}
    </Screen>
  );
}

export function AddressPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, L } = useI18n();
  const address = useShopStore((state) => state.address);
  const savedAddresses = useShopStore((state) => state.addresses);
  const addresses = savedAddresses.length > 0 ? savedAddresses : address ? [{ ...address, id: address.id ?? "legacy-default" }] : [];
  const saveAddress = useShopStore((state) => state.saveAddress);
  const selectAddress = useShopStore((state) => state.selectAddress);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(addresses.length === 0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [place, setPlace] = useState("");
  const [error, setError] = useState("");
  const backTo = (location.state as { from?: string } | null)?.from ?? "/account";
  const isSelectedAddress = (item: typeof addresses[number]) => item.id === address?.id || Boolean(
    address && item.name === address.name && item.phone === address.phone && item.address === address.address,
  );

  async function save() {
    if (!name.trim() || !place.trim() || phone.replace(/\D/g, "").length < 6) {
      setError(t("checkout.errMissing"));
      return;
    }
    try {
      await saveAddress({ ...(editingId ? { id: editingId } : {}), name: name.trim(), phone: phone.trim(), address: place.trim() });
      setIsAdding(false);
      setEditingId(null);
      setName(""); setPhone(""); setPlace(""); setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("checkout.errMissing"));
    }
  }

  function edit(item: typeof addresses[number]) {
    setEditingId(item.id ?? null); setName(item.name); setPhone(item.phone); setPlace(item.address); setIsAdding(true); setError("");
  }

  function addNew() {
    setEditingId(null); setName(""); setPhone(""); setPlace(""); setIsAdding(true); setError("");
  }

  return (
    <Screen tone="quiet" variant="list" pcWidth="medium" dock={isAdding ? <PrimaryDock label={t("account.saveAddress")} onClick={save} /> : undefined}>
      <StickyPageHeader title={t("account.addressTitle")} onBack={() => navigate(backTo)} backLabel={t("common.back")} tone="quiet" />
      <p className="note">{t("account.addressDesc")}</p>
      {!isAdding ? <div className="address-book-list">
        {addresses.map((item) => <article key={item.id} className={`glass address-saved${isSelectedAddress(item) ? " selected" : ""}`}>
          <button type="button" className="address-saved-select" onClick={() => {
            selectAddress(item);
            navigate(backTo, { replace: true });
          }}>
            <span className="address-saved-contact"><strong>{item.name}</strong><span>{item.phone}</span>{isSelectedAddress(item) ? <em>{L("默认", "Default", "Mặc định")}</em> : null}</span>
            <span className="address-saved-place">{item.address}</span>
          </button>
          <button type="button" className="address-saved-edit" onClick={() => edit(item)}>{L("编辑", "Edit", "Sửa")}</button>
        </article>)}
        <button type="button" className="glass address-add" onClick={addNew}>＋ {L("新增收货地址", "Add an address", "Thêm địa chỉ")}</button>
      </div> : <form
        className="stack mt-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="glass panel-list">
          <Field label={t("checkout.recipient")} value={name} onChange={setName} placeholder={t("checkout.recipient")} />
          <Field label={t("checkout.phone")} value={phone} onChange={setPhone} placeholder={t("auth.phonePlaceholder")} inputMode="tel" />
          <Suspense fallback={<div className="address-map-loading" role="status">{L("地图加载中…", "Loading map…", "Đang tải bản đồ…")}</div>}>
            <AddressMapPicker onAddress={setPlace} />
          </Suspense>
          <Field label={t("checkout.address")} value={place} onChange={setPlace} placeholder={t("checkout.address")} />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </form>}
    </Screen>
  );
}
