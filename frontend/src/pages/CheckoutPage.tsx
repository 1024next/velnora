import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Field, IconButton, Row, Screen, SectionLabel } from "../components/ui";
import { formatYuan } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function CheckoutPage() {
  const navigate = useNavigate();
  const { productText } = useI18n();
  const location = useLocation();
  const selectedIds = (location.state as { selectedIds?: string[] } | null)?.selectedIds;
  const cart = useShopStore((state) => state.cart);
  const catalog = useShopStore((state) => state.catalog);
  const address = useShopStore((state) => state.address);
  const user = useShopStore((state) => state.user);
  const placeOrder = useShopStore((state) => state.placeOrder);
  const token = useShopStore((state) => state.token);

  const [name, setName] = useState(address?.name ?? user?.nickname ?? "");
  const [phone, setPhone] = useState(address?.phone ?? user?.phone ?? "");
  const [place, setPlace] = useState(address?.address ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const selectedSet = selectedIds && selectedIds.length > 0 ? new Set(selectedIds) : null;
  const lines = cart
    .filter((line) => !selectedSet || selectedSet.has(line.productId))
    .map((line) => ({ ...line, product: catalog.products.find((product) => product.id === line.productId) }))
    .filter((line) => line.product);
  const total = lines.reduce((sum, line) => sum + (line.product?.price ?? 0) * line.qty, 0);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);

  async function submit() {
    if (!name.trim() || !place.trim() || phone.replace(/\D/g, "").length < 6) {
      setError("请填写收件人、手机和地址");
      return;
    }
    if (lines.length === 0) {
      setError("口袋是空的");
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
      );
      navigate(`/order/${order.id}`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setError(
        message.includes("fetch") || message.includes("Network") ? "服务暂时连不上，订单还在口袋里" : message || "订单没有提交",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen
      tone="quiet"
      variant="list"
      dock={
        <div className="pdp-dock">
          <div className="glass cart-checkout-bar">
            <div className="checkout-bar-left">
              <span className="checkout-bar-count">共 {count} 件</span>
              <span className="cart-checkout-total">
                实付 <b>{formatYuan(total)}</b>
              </span>
            </div>
            {token ? (
              <button
                type="submit"
                form="checkout"
                className="cart-checkout-btn pressable"
                disabled={pending || lines.length === 0}
              >
                {pending ? "正在提交" : "提交订单"}
              </button>
            ) : (
              <button
                type="button"
                className="cart-checkout-btn pressable"
                onClick={() => navigate("/login", { state: { from: "/checkout" } })}
              >
                登录后下单
              </button>
            )}
          </div>
        </div>
      }
    >
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label="返回口袋" onClick={() => navigate("/cart")} />
          <h1 className="notice-title">确认订单</h1>
        </div>
      </header>

      <form
        id="checkout"
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <SectionLabel>收货信息</SectionLabel>
          <div className="glass panel-list">
            <Field label="收件人" value={name} onChange={setName} placeholder="姓名" />
            <Field label="手机" value={phone} onChange={setPhone} placeholder="11 位手机" inputMode="tel" />
            <Field label="地址" value={place} onChange={setPlace} placeholder="街道和门牌" />
            <Field label="备注" value={note} onChange={setNote} placeholder="选填" />
          </div>
        </div>

        <div>
          <SectionLabel>商品清单</SectionLabel>
          {lines.length > 0 ? (
            <div className="glass panel-list cart-list">
              {lines.map((line) => (
                <Row
                  key={line.productId}
                  image={line.product?.image}
                  title={line.product ? productText(line.product, "name") : ""}
                  sub={`${line.qty} ${line.product?.unit ?? ""}`}
                  value={formatYuan((line.product?.price ?? 0) * line.qty)}
                />
              ))}
            </div>
          ) : (
            <p className="note">口袋是空的。</p>
          )}
        </div>

        <div className="glass panel-list">
          <Row title="商品总价" value={formatYuan(total)} />
          <Row title="配送方式" value="免运费" />
          <Row title="发货说明" value={catalog.shop.shipNote} />
        </div>

        {!token ? <p className="note">下单需要先登录账号，登录后口袋里的商品会保留。</p> : null}
        {error ? <p className="form-error">{error}</p> : null}
      </form>
    </Screen>
  );
}
