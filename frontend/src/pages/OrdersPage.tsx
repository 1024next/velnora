import { useEffect, useState } from "react";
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
  const refreshOrders=useShopStore((state)=>state.refreshOrders);
  const ordersLoading=useShopStore((state)=>state.ordersLoading);
  const ordersError=useShopStore((state)=>state.ordersError);
  const [filter,setFilter]=useState<"all"|"pending"|"shipped"|"done"|"cancelled"|"returns">("all");
  useEffect(()=>{void refreshOrders()},[refreshOrders]);
  const filteredOrders=orders.filter(order=>filter==="all"?true:filter==="returns"?Boolean(order.returnStatus):order.status===filter);
  const pendingId = orders.find((order) => order.status === "pending")?.id;

  return (
    <Screen
      tone="quiet"
      variant="list"
      pcWidth="medium"
      dock={orders.length === 0 ? <PrimaryDock label={t("common.goShop")} onClick={() => navigate("/shop")} /> : undefined}
    >
      <StickyPageHeader title={t("orders.title")} onBack={() => navigate("/account")} backLabel={t("common.back")} tone="quiet" />
      {ordersError?<div className="request-state warning" role="alert"><span>{t("orders.copy.couldNotSyncOrdersShowing")}</span><button type="button" className="text-btn" onClick={()=>void refreshOrders()}>{t("orders.copy.retry")}</button></div>:null}
      {ordersLoading&&orders.length===0?<div className="request-state" role="status">{t("orders.copy.loadingOrders")}</div>:orders.length === 0 ? (
        <p className="note">{t("orders.emptyDesc")}</p>
      ) : (
        <>
        <div className="order-filter-row" role="tablist" aria-label={t("orders.title")}>
          {(["all","pending","shipped","done","cancelled","returns"] as const).map((key)=><button type="button" role="tab" aria-selected={filter===key} className={filter===key?"order-filter active":"order-filter"} key={key} onClick={()=>setFilter(key)}>{key==="all"?t("common.all"):key==="returns"?t("orders.copy.afterSales"):statusLabel(key)}</button>)}
        </div>
        {filteredOrders.length===0?<div className="state-card"><p>{t("orders.copy.noOrdersInThisCategory")}</p><button type="button" className="text-btn" onClick={()=>setFilter("all")}>{t("orders.copy.viewAllOrders")}</button></div>:<div className="glass panel-list">
          {filteredOrders.map((order) => (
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
        </div>}
        </>
      )}
    </Screen>
  );
}

export function OrderDetailPage() {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const { t, unit, statusLabel, productText } = useI18n();
  const { id = "" } = useParams();
  const orders = useShopStore((state) => state.orders);
  const products = useShopStore((state) => state.catalog.products);
  const addToCart = useShopStore((state) => state.addToCart);
  const confirmReceipt = useShopStore((state) => state.confirmReceipt);
  const cancelOrder = useShopStore((state) => state.cancelOrder);
  const requestReturn = useShopStore((state) => state.requestReturn);
  const refreshOrders=useShopStore((state)=>state.refreshOrders);
  const ordersLoading=useShopStore((state)=>state.ordersLoading);
  useEffect(()=>{void refreshOrders()},[id,refreshOrders]);
  const [receiptError, setReceiptError] = useState("");
  const [receiptPending, setReceiptPending] = useState(false);
  const order = orders.find((item) => item.id === id);

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/orders");
  };

  if (!order && ordersLoading) {
    return <Screen tone="quiet" variant="list" pcWidth="medium"><StickyPageHeader title={t("orders.detailTitle")} onBack={goBack} backLabel={t("common.back")} tone="quiet"/><p className="request-state" role="status">{t("orders.copy.loadingOrder")}</p></Screen>;
  }
  if (!order) {
    return (
      <Screen tone="quiet" variant="list" pcWidth="medium" dock={<PrimaryDock label={t("orders.copy.backToHome")} onClick={() => navigate("/")} />}>
        <StickyPageHeader title={t("orders.copy.orderNotFound")} onBack={goBack} backLabel={t("common.back")} tone="quiet" />
        <p className="note">{t("orders.copy.thisOrderIsNotOn")}</p>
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
      setReceiptError(cause instanceof Error ? cause.message : t("orders.copy.couldNotConfirmReceipt"));
    } finally {
      setReceiptPending(false);
    }
  }

  async function cancel() {
    if (!order) return;
    const reason = window.prompt(t("orders.copy.whyAreYouCancelling"));
    if (reason === null) return;
    setReceiptPending(true); setReceiptError("");
    try { await cancelOrder(order.id, reason.trim()); }
    catch (cause) { setReceiptError(cause instanceof Error ? cause.message : t("orders.copy.couldNotCancelOrder")); }
    finally { setReceiptPending(false); }
  }

  async function startReturn() {
    if (!order) return;
    const reason = window.prompt(t("orders.copy.describeTheIssueAtLeast"));
    if (reason === null) return;
    setReceiptPending(true); setReceiptError("");
    try { await requestReturn(order.id, reason.trim()); }
    catch (cause) { setReceiptError(cause instanceof Error ? cause.message : t("orders.copy.couldNotSubmitReturnRequest")); }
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
            label={receiptPending ? t("orders.copy.confirming") : t("orders.copy.confirmReceipt")}
            disabled={receiptPending}
            loading={receiptPending}
            onClick={() => void receive()}
          />
        ) : (
          <PrimaryDock label={t("orders.copy.backToHome")} onClick={() => navigate("/")} />
        )
      }
    >
      <StickyPageHeader title={t("orders.detailTitle")} onBack={goBack} backLabel={t("common.back")} tone="scenic" className="order-detail-header" />
      <div className="stack order-detail-stack">
        <section className="glass clear panel-hero">
          <div className="panel-head">
            <strong>{t("orders.copy.orderProgress")}</strong>
            <em>{statusLabel(order.status)}</em>
          </div>
          {order.status === "cancelled" ? <p className="note">{t("orders.copy.orderCancelledInventoryWasReleased")}</p> : null}
          <div className="progress-row">
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
              <span className="progress-dot" style={{ left: `${progress}%` }} />
            </div>
          </div>
          <div className="stamps">
            <div className="stamp">
              <span>{t("orders.copy.placed")}</span>
              <b>{t("orders.copy.confirmed")}</b>
            </div>
            <div className="stamp">
              <span>{t("orders.copy.shipped")}</span>
              <b>{t("orders.copy.inTransit")}</b>
            </div>
            <div className="stamp">
              <span>{t("orders.copy.delivered")}</span>
              <b>{t("orders.copy.arrived")}</b>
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
          <Row title={t("orders.copy.orderId")} value={`${order.id} · ${formatMonthDay(order.createdAt)}`} />
          {order.discountAmount ? <Row title={t("checkout.discount")} value={`−${formatYuan(order.discountAmount)}`} /> : null}
          <Row title={t("orders.copy.totalPaid")} value={formatYuan(order.total)} />
          <Row title={t("checkout.recipient")} value={order.contact.name} />
          <Row title={t("checkout.phone")} value={order.contact.phone} />
          <Row title={t("checkout.address")} value={order.contact.address} />
          {order.carrier ? <Row title={t("orders.copy.carrier")} value={order.carrier} /> : null}
          {order.trackingNumber ? <Row title={t("orders.copy.trackingNumber")} value={order.trackingNumber} /> : null}
          {order.contact.note ? <Row title={t("checkout.note")} value={order.contact.note} /> : null}
        </div>
        {order.status === "pending" ? <button type="button" className="text-btn" disabled={receiptPending} onClick={() => void cancel()}>{t("orders.copy.cancelOrder")}</button> : null}
        {order.status === "done" && !order.returnStatus ? <button type="button" className="text-btn" disabled={receiptPending} onClick={() => void startReturn()}>{t("orders.copy.requestAReturn")}</button> : null}
        {order.returnStatus ? <section className="glass aftersales-status" aria-live="polite"><div className="panel-head"><strong>{t("orders.copy.afterSalesProgress")}</strong><em>{order.returnStatus === "requested" ? t("orders.copy.underReview") : order.returnStatus === "approved" ? t("orders.copy.requestApproved") : t("orders.copy.requestDeclined")}</em></div><div className="aftersales-track"><span className="aftersales-track-fill" style={{width:order.returnStatus==="requested"?"50%":"100%"}}/></div><div className="aftersales-stages"><span className="is-done">{t("orders.copy.submitted")}</span><span className={order.returnStatus!=="requested"?"is-done":""}>{t("orders.copy.review")}</span><span>{t("orders.copy.refundReturn")}</span></div>{order.returnReason?<p className="note aftersales-reason"><b>{t("orders.copy.requestReason")}</b> {order.returnReason}</p>:null}{order.returnStatus==="approved"?<p className="note">{t("orders.copy.thisShowsTheReviewDecision")}</p>:null}<button type="button" className="text-btn" onClick={()=>navigate("/support")}>{t("orders.copy.contactSupport")}</button></section>:null}
        {receiptError ? <p className="form-error">{receiptError}</p> : null}
        <button type="button" className="text-btn order-reorder-btn" onClick={reorder}>
          {t("orders.reorder")}
          <Icon name="chevron" size={13} className="chevron" />
        </button>
      </div>
    </Screen>
  );
}
