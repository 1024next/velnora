import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { Icon } from "../components/Icon";
import { VelnoraMark } from "../components/Logo";
import { Field, IconButton, PrimaryDock, Row, Screen, Sheet, TabBar } from "../components/ui";
import { formatYuan, iconFor } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { PwaInstallRow } from "../components/PwaInstallRow";
import { AddressMapPicker } from "../components/AddressMapPicker";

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
  const catalog = useShopStore((state) => state.catalog);
  const user = useShopStore((state) => state.user);
  const logout = useShopStore((state) => state.logout);
  const [studio, setStudio] = useState(false);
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
          className="glass account-profile pressable"
          onClick={() => (user ? setAccountSheet(true) : navigate("/login", { state: { from: "/account" } }))}
        >
          <VelnoraMark size={36} />
          <span className="account-profile-copy">
            <span className="account-profile-title">{user ? user.nickname : t("account.loginTitle")}</span>
            {user ? <span className="account-profile-meta">{maskPhone(user.phone)}</span> : null}
          </span>
          <Icon name="chevron" size={16} className="chevron" />
        </button>
        <div className="account-stats">
          <button type="button" className="glass account-stat pressable" onClick={() => navigate("/orders")}>
            <span className="account-stat-num">{pending.length}</span>
            <span className="account-stat-label">{t("account.pending")}</span>
          </button>
          <button type="button" className="glass account-stat pressable" onClick={() => navigate("/orders")}>
            <span className="account-stat-num">{done.length}</span>
            <span className="account-stat-label">{t("account.shipped")}</span>
          </button>
        </div>
        {nextOrder ? (
          <button type="button" className="glass account-link pressable" onClick={() => navigate(`/order/${nextOrder.id}`)}>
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
          />
          <Row
            icon="mapPin"
            title={t("account.address")}
            chevron
            onClick={() => navigate("/address")}
          />
          <Row
            icon="globe"
            title={t("account.language")}
            value={languageValue}
            chevron
            onClick={() => setLangSheet(true)}
          />
          <Row
            icon="store"
            title={t("account.storeInfo")}
            chevron
            onClick={() => setStudio(true)}
          />
          <Row
            icon="package"
            title={L("配送与售后", "Shipping & Returns", "Vận chuyển & hậu mãi")}
            chevron
            onClick={() => navigate("/service-policy")}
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
          <div className="glass panel-list">
            <Row icon="person" title={t("auth.phone")} value={user.phone} />
          </div>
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
  const { t, L } = useI18n();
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
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label={t("common.back")} onClick={() => navigate("/account")} />
          <h1 className="notice-title">{t("account.myFavorites")}</h1>
        </div>
      </header>
      {items.length === 0 ? (
        <p className="note">{t("account.favEmpty")}</p>
      ) : (
        <div className="glass panel-list">
          {items.map((product) => (
            <Row
              key={product.id}
              icon={iconFor(product.category)}
              image={product.image}
              title={product.name}
              sub={`${product.summary} · ${L(`剩 ${product.stock}`, `${product.stock} left`, `Còn ${product.stock}`)}`}
              value={formatYuan(product.price)}
              muted={product.stock <= 0}
              chevron
              onClick={() => navigate(`/product/${product.id}`)}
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

  function save() {
    if (!name.trim() || !place.trim() || phone.replace(/\D/g, "").length < 6) {
      setError(t("checkout.errMissing"));
      return;
    }
    saveAddress({ ...(editingId ? { id: editingId } : {}), name: name.trim(), phone: phone.trim(), address: place.trim() });
    setIsAdding(false);
    setEditingId(null);
    setName(""); setPhone(""); setPlace(""); setError("");
  }

  function edit(item: typeof addresses[number]) {
    setEditingId(item.id ?? null); setName(item.name); setPhone(item.phone); setPlace(item.address); setIsAdding(true); setError("");
  }

  function addNew() {
    setEditingId(null); setName(""); setPhone(""); setPlace(""); setIsAdding(true); setError("");
  }

  return (
    <Screen tone="quiet" variant="list" pcWidth="medium" dock={isAdding ? <PrimaryDock label={t("account.saveAddress")} onClick={save} /> : undefined}>
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label={t("common.back")} onClick={() => navigate(backTo)} />
          <h1 className="notice-title">{t("account.addressTitle")}</h1>
        </div>
      </header>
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
          <AddressMapPicker onAddress={setPlace} />
          <Field label={t("checkout.address")} value={place} onChange={setPlace} placeholder={t("checkout.address")} />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </form>}
    </Screen>
  );
}
