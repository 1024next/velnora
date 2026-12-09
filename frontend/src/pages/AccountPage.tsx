import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Field, Figure, IconButton, PrimaryDock, Row, Screen, Sheet, TabBar } from "../components/ui";
import { formatYuan, iconFor } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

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
  const address = useShopStore((state) => state.address);
  const catalog = useShopStore((state) => state.catalog);
  const user = useShopStore((state) => state.user);
  const logout = useShopStore((state) => state.logout);
  const [studio, setStudio] = useState(false);
  const [accountSheet, setAccountSheet] = useState(false);
  const [langSheet, setLangSheet] = useState(false);

  const pending = orders.filter((order) => order.status === "pending");
  const done = orders.filter((order) => order.status === "done" || order.status === "shipped");
  const nextOrder = pending[0];
  const orderUnit = t("common.ordersUnit") || undefined;

  return (
    <Screen tone="quiet" variant="list" dock={<TabBar current="account" />}>
      <h1 className="large-title">{t("account.title")}</h1>
      <div className="stack">
        {user ? (
          <button
            type="button"
            className="glass single pressable"
            onClick={() => setAccountSheet(true)}
          >
            <span className="row-icon">
              <Icon name="person" size={22} />
            </span>
            <span className="row-text">
              <span className="row-title">{user.nickname}</span>
              <span className="row-sub">{maskPhone(user.phone)}</span>
            </span>
            <Icon name="chevron" size={16} className="chevron" />
          </button>
        ) : (
          <button
            type="button"
            className="glass single pressable"
            onClick={() => navigate("/login", { state: { from: "/account" } })}
          >
            <span className="row-icon">
              <Icon name="person" size={22} />
            </span>
            <span className="row-text">
              <span className="row-title">{t("account.loginTitle")}</span>
              <span className="row-sub">{t("account.loginSub")}</span>
            </span>
            <Icon name="chevron" size={16} className="chevron" />
          </button>
        )}
        {nextOrder ? (
          <button type="button" className="glass single pressable" onClick={() => navigate(`/order/${nextOrder.id}`)}>
            <span className="row-icon">
              <Icon name="package" size={22} />
            </span>
            <span className="row-text">
              <span className="row-title">{t("account.pendingBanner")}</span>
              <span className="row-sub">{t("account.orderNo", { id: nextOrder.id })}</span>
            </span>
            <Icon name="chevron" size={16} className="chevron" />
          </button>
        ) : null}
        <div className="tiles">
          <div className="glass tile">
            <div className="label">{t("account.pending")}</div>
            <Figure value={pending.length} unit={orderUnit} size="tile" />
            <p className="note">{t("account.pendingDesc")}</p>
          </div>
          <div className="glass tile">
            <div className="label">{t("account.shipped")}</div>
            <Figure value={done.length} unit={orderUnit} size="tile" />
            <p className="note">{t("account.shippedDesc")}</p>
          </div>
        </div>
        <div className="glass panel-list">
          <Row
            icon="package"
            title={t("account.myOrders")}
            sub={orders.length ? t("account.ordersCount", { n: orders.length }) : t("account.noOrders")}
            chevron
            onClick={() => navigate("/orders")}
          />
          <Row
            icon="mapPin"
            title={t("account.address")}
            sub={address ? address.address : t("account.addAddress")}
            chevron
            onClick={() => navigate("/address")}
          />
          <Row
            icon="globe"
            title={t("account.language")}
            sub={t("account.languageDesc")}
            chevron
            onClick={() => setLangSheet(true)}
          />
          <Row
            icon="store"
            title={t("account.storeInfo")}
            sub={`${catalog.shop.place} · ${catalog.shop.hours}`}
            chevron
            onClick={() => setStudio(true)}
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
              sub="英文界面"
              current={locale === "en"}
              onClick={() => {
                setLocale("en");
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
              {catalog.shop.place} {t("account.offlineStore")}
            </p>
            <p className="note">{catalog.shop.address}</p>
          </div>
          <div className="glass panel-list">
            <Row icon="store" title={t("account.hours")} sub={catalog.shop.hours} current />
            <Row icon="package" title={t("account.shipping")} sub={catalog.shop.shipNote} />
          </div>
        </Sheet>
      ) : null}
    </Screen>
  );
}

export function FavoritesPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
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
              sub={`${product.summary} · ${t("common.stockLeft")} ${product.stock}`}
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
  const { t } = useI18n();
  const address = useShopStore((state) => state.address);
  const saveAddress = useShopStore((state) => state.saveAddress);
  const [name, setName] = useState(address?.name ?? "");
  const [phone, setPhone] = useState(address?.phone ?? "");
  const [place, setPlace] = useState(address?.address ?? "");
  const [error, setError] = useState("");

  function save() {
    if (!name.trim() || !place.trim() || phone.replace(/\D/g, "").length < 6) {
      setError(t("checkout.errMissing"));
      return;
    }
    saveAddress({ name: name.trim(), phone: phone.trim(), address: place.trim() });
    navigate("/account");
  }

  return (
    <Screen tone="quiet" variant="list" dock={<PrimaryDock label={t("account.saveAddress")} onClick={save} />}>
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label={t("common.back")} onClick={() => navigate("/account")} />
          <h1 className="notice-title">{t("account.addressTitle")}</h1>
        </div>
      </header>
      <p className="note">{t("account.addressDesc")}</p>
      <form
        className="stack mt-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="glass panel-list">
          <Field label={t("checkout.recipient")} value={name} onChange={setName} placeholder={t("checkout.recipient")} />
          <Field label={t("checkout.phone")} value={phone} onChange={setPhone} placeholder={t("auth.phonePlaceholder")} inputMode="tel" />
          <Field label={t("checkout.address")} value={place} onChange={setPlace} placeholder={t("checkout.address")} />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </form>
    </Screen>
  );
}
