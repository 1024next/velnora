import { useState } from "react";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Field, LoadingMark, Row, Screen, SectionLabel } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { formatYuan } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { couponApi } from "../api";
import type { UserCoupon } from "../types/shop";

export function CheckoutPage() {
  const navigate = useNavigate();
  const { t, productText, count, unit } = useI18n();
  const location = useLocation();
  const selectedIds = (location.state as { selectedIds?: string[] } | null)?.selectedIds;
  const cart = useShopStore((state) => state.cart);
  const catalog = useShopStore((state) => state.catalog);
  const address = useShopStore((state) => state.address);
  const user = useShopStore((state) => state.user);
  const placeOrder = useShopStore((state) => state.placeOrder);
  const token = useShopStore((state) => state.token);
  const [coupons, setCoupons] = useState<UserCoupon[]>([]);
  const [selectedCouponId, setSelectedCouponId] = useState<number | null>(null);
  const [couponLoadFailed, setCouponLoadFailed] = useState(false);

  useEffect(() => {
    if (!token) navigate("/login", { replace: true, state: { from: "/checkout" } });
  }, [navigate, token]);

  const [name, setName] = useState(address?.name ?? user?.nickname ?? "");
  const [phone, setPhone] = useState(address?.phone ?? user?.phone ?? "");
  const place = address?.address ?? "";
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const selectedSet = selectedIds && selectedIds.length > 0 ? new Set(selectedIds) : null;
  const lines = cart
    .filter((line) => !selectedSet || selectedSet.has(line.productId))
    .map((line) => ({ ...line, product: catalog.products.find((product) => product.id === line.productId) }))
    .filter((line) => line.product);
  const total = lines.reduce((sum, line) => sum + (line.product?.price ?? 0) * line.qty, 0);
  const selectedCoupon = coupons.find((coupon) => coupon.id === selectedCouponId);
  const discount = selectedCoupon && total >= selectedCoupon.minimumSpend ? Math.min(total, selectedCoupon.discountAmount) : 0;
  const payable = total - discount;
  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setCoupons([]);
    setSelectedCouponId(null);
    setCouponLoadFailed(false);
    void couponApi.mine(token, controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      setCoupons(items);
    }).catch(() => {
      if (!controller.signal.aborted) setCouponLoadFailed(true);
    });
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    setSelectedCouponId((current) => {
      const selected = coupons.find((coupon) => coupon.id === current);
      if (selected && total >= selected.minimumSpend) return selected.id;
      return coupons.find((coupon) => total >= coupon.minimumSpend)?.id ?? null;
    });
  }, [coupons, total]);

  async function submit() {
    if (!name.trim() || !place.trim() || phone.replace(/\D/g, "").length < 6) {
      setError(t("checkout.errMissing"));
      return;
    }
    if (lines.length === 0) {
      setError(t("checkout.errEmpty"));
      return;
    }
    setPending(true);
    setError("");
    try {
      const order = await placeOrder(
        {
          name: name.trim(),
          phone: phone.trim(),
          address: place.trim(),
          note: note.trim(),
        },
        selectedIds,
        selectedCouponId ?? undefined,
      );
      navigate(`/order/${order.id}`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setError(
        message.includes("fetch") || message.includes("Network")
          ? t("checkout.copy.connectionErrorYourBagIs")
          : message || t("checkout.copy.couldNotSubmitOrder"),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen
      tone="quiet"
      variant="list"
      pcWidth="medium"
      dock={
        <div className="checkout-dock">
          <div className="glass cart-checkout-bar">
            <div className="checkout-bar-left">
              <span className="checkout-bar-count">{count(itemCount, "item")}</span>
              <span className="cart-checkout-total">
                {t("checkout.copy.total")} <b>{formatYuan(payable)}</b>
              </span>
            </div>
            {token ? (
              <button
                type="submit"
                form="checkout"
                className="cart-checkout-btn pressable"
                disabled={pending || lines.length === 0}
                aria-busy={pending}
              >
                {pending ? <LoadingMark /> : null}
                {pending ? t("checkout.submitting") : t("checkout.submit")}
              </button>
            ) : (
              <button
                type="button"
                className="cart-checkout-btn pressable"
                onClick={() => navigate("/login", { state: { from: "/checkout" } })}
              >
                {t("checkout.copy.signInToOrder")}
              </button>
            )}
          </div>
        </div>
      }
    >
      <StickyPageHeader title={t("checkout.title")} onBack={() => navigate("/cart")} backLabel={t("common.back")} tone="quiet" />

      <form
        id="checkout"
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <SectionLabel>{t("checkout.copy.shippingInfo")}</SectionLabel>
          <div className="glass panel-list">
            <Field label={t("checkout.recipient")} value={name} onChange={setName} placeholder={t("checkout.copy.fullName")} />
            <Field label={t("checkout.phone")} value={phone} onChange={setPhone} placeholder={t("checkout.copy.phoneNumber")} inputMode="tel" />
            <Row title={t("checkout.address")} sub={place || t("checkout.copy.chooseADeliveryAddress")} chevron onClick={() => navigate("/address", { state: { from: "/checkout" } })} />
            <Field label={t("checkout.note")} value={note} onChange={setNote} placeholder={t("checkout.notePlaceholder")} />
          </div>
        </div>

        <div>
          <SectionLabel>{t("checkout.copy.orderItems")}</SectionLabel>
          {lines.length > 0 ? (
            <div className="glass panel-list cart-list">
              {lines.map((line) => (
                <Row
                  key={line.productId}
                  image={line.product?.image}
                  title={line.product ? productText(line.product, "name") : ""}
                  sub={`${line.qty} ${unit(line.product?.unit ?? "")}`}
                  value={formatYuan((line.product?.price ?? 0) * line.qty)}
                />
              ))}
            </div>
          ) : (
            <p className="note">{t("cart.empty")}</p>
          )}
        </div>

        <div className="glass panel-list">
          <Row title={t("checkout.copy.subtotal")} value={formatYuan(total)} />
          {couponLoadFailed ? <p className="note checkout-coupon-error">{t("checkout.couponLoadFailed")}</p> : null}
          {coupons.length > 0 ? (
            <div className="checkout-coupon-block">
              <p>{t("checkout.coupon")}</p>
              {coupons.map((coupon) => {
                const eligible = total >= coupon.minimumSpend;
                const active = selectedCouponId === coupon.id;
                return <button key={coupon.id} type="button" className={`checkout-coupon-option${active ? " selected" : ""}${eligible ? "" : " disabled"}`} disabled={!eligible} onClick={() => setSelectedCouponId(active ? null : coupon.id)}>
                  <span><strong>{formatYuan(coupon.discountAmount)}</strong><small>{eligible ? t("campaign.minimumSpend", { amount: coupon.minimumSpend }) : t("checkout.couponUnavailable")}</small></span>
                  <span className="checkout-coupon-check">{active ? "✓" : "○"}</span>
                </button>;
              })}
            </div>
          ) : null}
          {discount > 0 ? <Row title={t("checkout.discount")} value={`−${formatYuan(discount)}`} /> : null}
          <Row title={t("checkout.copy.shipping")} value={t("checkout.copy.freeShipping")} />
          <Row title={t("checkout.copy.fulfillment")} value={catalog.shop.shipNote || t("checkout.copy.fallbackShippingNote")} />
          <Row
            icon="package"
            title={t("checkout.copy.shippingReturnsPolicy")}
            sub={t("checkout.copy.deliveryDetailsAndHelpWith")}
            chevron
            onClick={() => navigate("/service-policy")}
          />
        </div>

        {!token ? (
          <p className="note">
            {t("checkout.copy.pleaseSignInToPlace")}
          </p>
        ) : null}
        {error ? <p className="form-error">{error}</p> : null}
      </form>
    </Screen>
  );
}
