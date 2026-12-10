import { useState } from "react";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Field, IconButton, LoadingMark, Row, Screen, SectionLabel } from "../components/ui";
import { formatYuan } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function CheckoutPage() {
  const navigate = useNavigate();
  const { t, productText, count, unit, L } = useI18n();
  const location = useLocation();
  const selectedIds = (location.state as { selectedIds?: string[] } | null)?.selectedIds;
  const cart = useShopStore((state) => state.cart);
  const catalog = useShopStore((state) => state.catalog);
  const address = useShopStore((state) => state.address);
  const user = useShopStore((state) => state.user);
  const placeOrder = useShopStore((state) => state.placeOrder);
  const token = useShopStore((state) => state.token);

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
  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);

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
      );
      navigate(`/order/${order.id}`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setError(
        message.includes("fetch") || message.includes("Network")
          ? L("服务暂时连不上，订单还在口袋里", "Connection error — your bag is still saved", "Lỗi kết nối — giỏ hàng của bạn vẫn được giữ")
          : message || L("订单没有提交", "Could not submit order", "Không thể gửi đơn hàng"),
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
                {L("实付", "Total", "Thanh toán")} <b>{formatYuan(total)}</b>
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
                {L("登录后下单", "Sign in to Order", "Đăng nhập để đặt")}
              </button>
            )}
          </div>
        </div>
      }
    >
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label={t("common.back")} onClick={() => navigate("/cart")} />
          <h1 className="notice-title">{t("checkout.title")}</h1>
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
          <SectionLabel>{L("收货信息", "Shipping Info", "Thông tin nhận hàng")}</SectionLabel>
          <div className="glass panel-list">
            <Field label={t("checkout.recipient")} value={name} onChange={setName} placeholder={L("姓名", "Full name", "Họ và tên")} />
            <Field label={t("checkout.phone")} value={phone} onChange={setPhone} placeholder={L("手机号", "Phone number", "Số điện thoại")} inputMode="tel" />
            <Row title={t("checkout.address")} sub={place || L("选择收货地址", "Choose a delivery address", "Chọn địa chỉ giao hàng")} chevron onClick={() => navigate("/address", { state: { from: "/checkout" } })} />
            <Field label={t("checkout.note")} value={note} onChange={setNote} placeholder={t("checkout.notePlaceholder")} />
          </div>
        </div>

        <div>
          <SectionLabel>{L("商品清单", "Order Items", "Danh sách sản phẩm")}</SectionLabel>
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
          <Row title={L("商品总价", "Subtotal", "Tạm tính")} value={formatYuan(total)} />
          <Row title={L("配送方式", "Shipping", "Vận chuyển")} value={L("免运费", "Free Shipping", "Miễn phí")} />
          <Row title={L("发货说明", "Fulfillment", "Giao hàng")} value={L(catalog.shop.shipNote, "Ships within 24–48h globally", "Gửi hàng toàn cầu trong 24–48 giờ")} />
          <Row
            icon="package"
            title={L("配送与售后政策", "Shipping & returns policy", "Chính sách vận chuyển & đổi trả")}
            sub={L("查看配送说明与问题处理方式", "Delivery details and help with order issues", "Thông tin giao hàng và hỗ trợ đơn hàng")}
            chevron
            onClick={() => navigate("/service-policy")}
          />
        </div>

        {!token ? (
          <p className="note">
            {L(
              "下单需要先登录账号，登录后口袋里的商品会保留。",
              "Please sign in to place your order. Items in your bag will be kept.",
              "Vui lòng đăng nhập để đặt hàng. Giỏ hàng của bạn sẽ được giữ nguyên.",
            )}
          </p>
        ) : null}
        {error ? <p className="form-error">{error}</p> : null}
      </form>
    </Screen>
  );
}
