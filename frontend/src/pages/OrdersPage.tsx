import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, PrimaryDock, Row, Screen } from "../components/ui";
import { formatMonthDay, formatYuan } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function OrdersPage() {
  const navigate = useNavigate();
  const { t, count, statusLabel } = useI18n();
  const orders = useShopStore((state) => state.orders);
  const pendingId = orders.find((order) => order.status === "pending")?.id;

  return (
    <Screen
      tone="quiet"
      variant="list"
      pcWidth="medium"
      dock={orders.length === 0 ? <PrimaryDock label={t("common.goShop")} onClick={() => navigate("/shop")} /> : undefined}
    >
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label={t("common.back")} onClick={() => navigate("/account")} />
          <h1 className="notice-title">{t("orders.title")}</h1>
        </div>
      </header>
      {orders.length === 0 ? (
        <p className="note">{t("orders.emptyDesc")}</p>
      ) : (
        <div className="glass panel-list">
          {orders.map((order) => (
            <Row
              key={order.id}
              icon="bag"
              title={order.id}
              sub={`${formatMonthDay(order.createdAt)} · ${count(order.items.length, "item")}`}
              value={statusLabel(order.status)}
              current={order.id === pendingId}
              chevron
              onClick={() => navigate(`/order/${order.id}`)}
            />
          ))}
        </div>
      )}
    </Screen>
  );
}

export function OrderDetailPage() {
  const navigate = useNavigate();
  const { t, L, unit, statusLabel, productText } = useI18n();
  const { id = "" } = useParams();
  const orders = useShopStore((state) => state.orders);
  const products = useShopStore((state) => state.catalog.products);
  const addToCart = useShopStore((state) => state.addToCart);
  const confirmReceipt = useShopStore((state) => state.confirmReceipt);
  const [receiptError, setReceiptError] = useState("");
  const [receiptPending, setReceiptPending] = useState(false);
  const order = orders.find((item) => item.id === id);

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/orders");
  };

  if (!order) {
    return (
      <Screen tone="quiet" variant="list" pcWidth="medium" dock={<PrimaryDock label={L("返回首页", "Back to Home", "Về trang chủ")} onClick={() => navigate("/")} />}>
        <header className="toolbar">
          <IconButton name="back" label={t("common.back")} onClick={goBack} />
        </header>
        <h1 className="large-title">{L("没有这单", "Order Not Found", "Không tìm thấy đơn")}</h1>
        <p className="note">{L("它不在这台设备上。", "This order is not on this device.", "Đơn hàng không có trên thiết bị này.")}</p>
      </Screen>
    );
  }

  const progress = order.status === "done" ? 100 : order.status === "shipped" ? 56 : 16;

  async function receive() {
    if (!order) return;
    setReceiptPending(true);
    setReceiptError("");
    try {
      await confirmReceipt(order.id);
    } catch (cause) {
      setReceiptError(cause instanceof Error ? cause.message : L("确认收货没有成功", "Could not confirm receipt", "Không thể xác nhận đã nhận"));
    } finally {
      setReceiptPending(false);
    }
  }

  function reorder() {
    if (!order) return;
    for (const item of order.items) {
      for (let i = 0; i < item.qty; i += 1) {
        addToCart(item.productId);
      }
    }
    navigate("/cart");
  }

  return (
    <Screen
      tone="scenic"
      variant="list"
      pcWidth="medium"
      dock={
        order.status === "shipped" ? (
          <PrimaryDock
            label={receiptPending ? L("正在确认", "Confirming...", "Đang xác nhận...") : L("确认收货", "Confirm Receipt", "Xác nhận đã nhận")}
            disabled={receiptPending}
            loading={receiptPending}
            onClick={() => void receive()}
          />
        ) : (
          <PrimaryDock label={L("返回首页", "Back to Home", "Về trang chủ")} onClick={() => navigate("/")} />
        )
      }
    >
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label={t("common.back")} onClick={goBack} />
          <h1 className="notice-title">{t("orders.detailTitle")}</h1>
        </div>
      </header>
      <div className="stack">
        <section className="glass clear panel-hero">
          <div className="panel-head">
            <strong>{L("流转进度", "Order Progress", "Tiến độ đơn hàng")}</strong>
            <em>{statusLabel(order.status)}</em>
          </div>
          <div className="progress-row">
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
              <span className="progress-dot" style={{ left: `${progress}%` }} />
            </div>
          </div>
          <div className="stamps">
            <div className="stamp">
              <span>{L("已收下", "Placed", "Đã đặt")}</span>
              <b>{L("已接单", "Confirmed", "Đã xác nhận")}</b>
            </div>
            <div className="stamp">
              <span>{L("已发出", "Shipped", "Đang giao")}</span>
              <b>{L("在路上", "In Transit", "Đang vận chuyển")}</b>
            </div>
            <div className="stamp">
              <span>{L("已完成", "Delivered", "Hoàn tất")}</span>
              <b>{L("已送到", "Arrived", "Đã nhận")}</b>
            </div>
          </div>
        </section>

        <div className="glass panel-list cart-list">
          {order.items.map((item) => {
            const product = products.find((p) => p.id === item.productId);
            return (
              <Row
                key={item.productId}
                image={product?.image || `https://picsum.photos/seed/velnora-${item.productId}/800/800`}
                title={product ? productText(product, "name") : item.name}
                sub={`${item.qty} ${unit(item.unit)}`}
                value={formatYuan(item.price * item.qty)}
                chevron
                onClick={() => navigate(`/product/${item.productId}`)}
              />
            );
          })}
        </div>
        <div className="glass panel-list">
          <Row title={L("订单号", "Order ID", "Mã đơn")} value={`${order.id} · ${formatMonthDay(order.createdAt)}`} />
          <Row title={L("实付金额", "Total Paid", "Tổng thanh toán")} value={formatYuan(order.total)} />
          <Row title={t("checkout.recipient")} value={order.contact.name} />
          <Row title={t("checkout.phone")} value={order.contact.phone} />
          <Row title={t("checkout.address")} value={order.contact.address} />
          {order.contact.note ? <Row title={t("checkout.note")} value={order.contact.note} /> : null}
        </div>
        {receiptError ? <p className="form-error">{receiptError}</p> : null}
        <button type="button" className="text-btn" onClick={reorder}>
          {t("orders.reorder")}
          <Icon name="chevron" size={13} className="chevron" />
        </button>
      </div>
    </Screen>
  );
}
