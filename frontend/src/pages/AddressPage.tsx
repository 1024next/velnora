import { lazy, Suspense, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Field, PrimaryDock, Screen } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

const AddressMapPicker = lazy(() => import("../components/AddressMapPicker").then(({ AddressMapPicker }) => ({ default: AddressMapPicker })));

export function AddressPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();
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
            <span className="address-saved-contact"><strong>{item.name}</strong><span>{item.phone}</span>{isSelectedAddress(item) ? <em>{t("account.copy.default")}</em> : null}</span>
            <span className="address-saved-place">{item.address}</span>
          </button>
          <button type="button" className="address-saved-edit" onClick={() => edit(item)}>{t("account.copy.edit")}</button>
        </article>)}
        <button type="button" className="glass address-add" onClick={addNew}>＋ {t("account.copy.addAnAddress")}</button>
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
          <Suspense fallback={<div className="address-map-loading" role="status">{t("account.copy.loadingMap")}</div>}>
            <AddressMapPicker onAddress={setPlace} />
          </Suspense>
          <Field label={t("checkout.address")} value={place} onChange={setPlace} placeholder={t("checkout.address")} />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </form>}
    </Screen>
  );
}
