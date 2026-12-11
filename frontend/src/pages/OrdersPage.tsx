import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PrimaryDock, Row, Screen } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { formatMonthDay, formatYuan } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { useProductNavigation } from "../lib/productNavigation";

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
      <StickyPageHeader title={t("orders.title")} onBack={() => navigate("/account")} backLabel={t("common.back")} tone="quiet" />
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
  const openProduct = useProductNavigation();
  const { t, L, unit, statusLabel, productText } = useI18n();
  const { id = "" } = useParams();
  const orders = useShopStore((state) => state.orders);
  const products = useShopStore((state) => state.catalog.products);
  const addToCart = useShopStore((state) => state.addToCart);
  const confirmReceipt = useShopStore((state) => state.confirmReceipt);
  const cancelOrder = useShopStore((state) => state.cancelOrder);
  const requestReturn = useShopStore((state) => state.requestReturn);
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
        <StickyPageHeader title={L("没有这单", "Order Not Found", "Không tìm thấy đơn")} onBack={goBack} backLabel={t("common.back")} tone="quiet" />
        <p className="note">{L("它不在这台设备上。", "This order is not on this device.", "Đơn hàng không có trên thiết bị này.")}</p>
      </Screen>
    );
  }

  const progress = order.status === "done" ? 100 : order.status === "shipped" ? 56 : order.status === "cancelled" ? 0 : 16;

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

  async function cancel() {
    if (!order) return;
    const reason = window.prompt(L("请填写取消原因", "Why are you cancelling?", "Lý do hủy đơn?"));
    if (reason === null) return;
    setReceiptPending(true); setReceiptError("");
    try { await cancelOrder(order.id, reason.trim()); }
    catch (cause) { setReceiptError(cause instanceof Error ? cause.message : L("取消订单失败", "Could not cancel order", "Không thể hủy đơn")); }
    finally { setReceiptPending(false); }
  }

  async function startReturn() {
    if (!order) return;
    const reason = window.prompt(L("请描述售后问题（至少 5 个字）", "Describe the issue (at least 5 characters)", "Mô tả vấn đề (ít nhất 5 ký tự)"));
    if (reason === null) return;
    setReceiptPending(true); setReceiptError("");
    try { await requestReturn(order.id, reason.trim()); }
    catch (cause) { setReceiptError(cause instanceof Error ? cause.message : L("提交售后申请失败", "Could not submit return request", "Không thể gửi yêu cầu trả hàng")); }
    finally { setReceiptPending(false); }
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
      <StickyPageHeader title={t("orders.detailTitle")} onBack={goBack} backLabel={t("common.back")} tone="scenic" className="order-detail-header" />
      <div className="stack order-detail-stack">
        <section className="glass clear panel-hero">
          <div className="panel-head">
            <strong>{L("流转进度", "Order Progress", "Tiến độ đơn hàng")}</strong>
            <em>{statusLabel(order.status)}</em>
          </div>
          {order.status === "cancelled" ? <p className="note">{L("订单已取消，库存已恢复。", "Order cancelled; inventory was released.", "Đơn đã hủy; tồn kho đã được hoàn lại.")}</p> : null}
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
                onClick={() => openProduct(item.productId)}
              />
            );
          })}
        </div>
        <div className="glass panel-list order-detail-meta">
          <Row title={L("订单号", "Order ID", "Mã đơn")} value={`${order.id} · ${formatMonthDay(order.createdAt)}`} />
          <Row title={L("实付金额", "Total Paid", "Tổng thanh toán")} value={formatYuan(order.total)} />
          <Row title={t("checkout.recipient")} value={order.contact.name} />
          <Row title={t("checkout.phone")} value={order.contact.phone} />
          <Row title={t("checkout.address")} value={order.contact.address} />
          {order.carrier ? <Row title={L("物流公司", "Carrier", "Đơn vị vận chuyển")} value={order.carrier} /> : null}
          {order.trackingNumber ? <Row title={L("运单号", "Tracking number", "Mã vận đơn")} value={order.trackingNumber} /> : null}
          {order.contact.note ? <Row title={t("checkout.note")} value={order.contact.note} /> : null}
        </div>
        {order.status === "pending" ? <button type="button" className="text-btn" disabled={receiptPending} onClick={() => void cancel()}>{L("取消订单", "Cancel order", "Hủy đơn hàng")}</button> : null}
        {order.status === "done" && !order.returnStatus ? <button type="button" className="text-btn" disabled={receiptPending} onClick={() => void startReturn()}>{L("申请退货 / 售后", "Request a return", "Yêu cầu trả hàng")}</button> : null}
        {order.returnStatus ? <p className="note">{L("售后状态", "Return request", "Yêu cầu trả hàng")}: {order.returnStatus === "requested" ? L("审核中", "Under review", "Đang xem xét") : order.returnStatus === "approved" ? L("已通过", "Approved", "Đã duyệt") : L("未通过", "Declined", "Bị từ chối")} {order.returnReason ? `· ${order.returnReason}` : ""}</p> : null}
        {receiptError ? <p className="form-error">{receiptError}</p> : null}
        <button type="button" className="text-btn order-reorder-btn" onClick={reorder}>
          {t("orders.reorder")}
          <Icon name="chevron" size={13} className="chevron" />
        </button>
      </div>
    </Screen>
  );
}
