import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, PrimaryDock, Row, Screen } from "../components/ui";
import { formatMonthDay, formatYuan, statusLabel } from "../lib/format";
import { useShopStore } from "../stores/useShopStore";

export function OrdersPage() {
  const navigate = useNavigate();
  const orders = useShopStore((state) => state.orders);
  const pendingId = orders.find((order) => order.status === "pending")?.id;

  return (
    <Screen
      tone="quiet"
      variant="list"
      dock={orders.length === 0 ? <PrimaryDock label="去选购" onClick={() => navigate("/shop")} /> : undefined}
    >
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label="返回" onClick={() => navigate("/account")} />
          <h1 className="notice-title">订单</h1>
        </div>
      </header>
      {orders.length === 0 ? (
        <p className="note">还没有收下的订单。</p>
      ) : (
        <div className="glass panel-list">
          {orders.map((order) => (
            <Row
              key={order.id}
              icon="bag"
              title={order.id}
              sub={`${formatMonthDay(order.createdAt)} · ${order.items.length} 件`}
              value={statusLabel[order.status]}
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
      <Screen tone="quiet" variant="list" dock={<PrimaryDock label="返回首页" onClick={() => navigate("/")} />}>
        <header className="toolbar">
          <IconButton name="back" label="返回" onClick={goBack} />
        </header>
        <h1 className="large-title">没有这单</h1>
        <p className="note">它不在这台设备上。</p>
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
      setReceiptError(cause instanceof Error ? cause.message : "确认收货没有成功");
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
      dock={
        order.status === "shipped" ? (
          <PrimaryDock
            label={receiptPending ? "正在确认" : "确认收货"}
            disabled={receiptPending}
            onClick={() => void receive()}
          />
        ) : (
          <PrimaryDock label="返回首页" onClick={() => navigate("/")} />
        )
      }
    >
      <header className="toolbar notice-toolbar">
        <div className="notice-toolbar-left">
          <IconButton name="back" label="返回" onClick={goBack} />
          <h1 className="notice-title">订单详情</h1>
        </div>
      </header>
      <div className="stack">
        <section className="glass clear panel-hero">
          <div className="panel-head">
            <strong>流转进度</strong>
            <em>{statusLabel[order.status]}</em>
          </div>
          <div className="progress-row">
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
              <span className="progress-dot" style={{ left: `${progress}%` }} />
            </div>
          </div>
          <div className="stamps">
            <div className="stamp">
              <span>已收下</span>
              <b>工作室</b>
            </div>
            <div className="stamp">
              <span>已发出</span>
              <b>在路上</b>
            </div>
            <div className="stamp">
              <span>已完成</span>
              <b>已送到</b>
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
                title={item.name}
                sub={`${item.qty} ${item.unit}`}
                value={formatYuan(item.price * item.qty)}
                chevron
                onClick={() => navigate(`/product/${item.productId}`)}
              />
            );
          })}
        </div>
        <div className="glass panel-list">
          <Row title="订单号" value={`${order.id} · ${formatMonthDay(order.createdAt)}`} />
          <Row title="实付金额" value={formatYuan(order.total)} />
          <Row title="收件人" value={order.contact.name} />
          <Row title="手机" value={order.contact.phone} />
          <Row title="地址" value={order.contact.address} />
          {order.contact.note ? <Row title="备注" value={order.contact.note} /> : null}
        </div>
        {receiptError ? <p className="form-error">{receiptError}</p> : null}
        <button type="button" className="text-btn" onClick={reorder}>
          再来一单
          <Icon name="chevron" size={13} className="chevron" />
        </button>
      </div>
    </Screen>
  );
}
