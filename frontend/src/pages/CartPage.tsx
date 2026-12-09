import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Screen, Sheet, TabBar } from "../components/ui";
import { formatYuan, iconFor } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

export function CartPage() {
  const navigate = useNavigate();
  const { catLabel, productText } = useI18n();
  const cart = useShopStore((state) => state.cart);
  const catalog = useShopStore((state) => state.catalog);
  const setQty = useShopStore((state) => state.setQty);
  const addToCart = useShopStore((state) => state.addToCart);
  const [editing, setEditing] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Drop selection for items removed from cart; default is unselected.
  useEffect(() => {
    const cartIds = new Set(cart.map((line) => line.productId));
    setSelectedIds((prev) => prev.filter((id) => cartIds.has(id)));
  }, [cart.map((l) => l.productId).join(",")]);

  const lines = cart.map((line) => ({
    ...line,
    product: catalog.products.find((product) => product.id === line.productId),
  }));

  const selectedSet = new Set(selectedIds);
  const selectedLines = lines.filter((line) => selectedSet.has(line.productId));
  const selectedTotal = selectedLines.reduce((sum, line) => sum + (line.product?.price ?? 0) * line.qty, 0);
  const selectedCount = selectedLines.reduce((sum, line) => sum + line.qty, 0);
  const allSelected = lines.length > 0 && lines.every((line) => selectedSet.has(line.productId));
  const blocked =
    selectedLines.length === 0 || selectedLines.some((line) => !line.product || line.qty > line.product.stock);
  const editingLine = lines.find((line) => line.productId === editing);

  const inCartIds = new Set(cart.map((line) => line.productId));
  const recommended = lines
    .map((line) => catalog.products.find((p) => p.id === line.product?.pairsWith))
    .find((p) => p && p.stock > 0 && !inCartIds.has(p.id));

  function toggleOne(productId: string) {
    setSelectedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(lines.map((line) => line.productId));
    }
  }

  return (
    <Screen
      tone="scenic"
      variant="list"
      dock={
        <>
          {lines.length > 0 ? (
            <div className="cart-checkout-dock">
              <div className="glass cart-checkout-bar">
                <button type="button" className="cart-select-all pressable" onClick={toggleAll}>
                  <span className={`cart-check${allSelected ? " checked" : ""}`}>
                    {allSelected ? (
                      <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
                        <path
                          d="M2.2 6.3 4.8 8.9 9.8 3.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>
                  <span>全选</span>
                </button>
                <div className="cart-checkout-right">
                  <span className="cart-checkout-total">
                    合计 <b>{formatYuan(selectedTotal)}</b>
                  </span>
                  <button
                    type="button"
                    className="cart-checkout-btn pressable"
                    disabled={blocked}
                    onClick={() =>
                      navigate("/checkout", { state: { selectedIds: selectedLines.map((line) => line.productId) } })
                    }
                  >
                    去结算{selectedCount > 0 ? ` (${selectedCount})` : ""}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
          <TabBar current="cart" />
        </>
      }
    >
      <h1 className="large-title">口袋</h1>
      <div className={`stack${lines.length > 0 ? " cart-stack" : ""}`}>
        {lines.length > 0 ? (
          <div className="glass panel-list cart-list">
            {lines.map((line) => {
              const checked = selectedSet.has(line.productId);
              return (
                <div key={line.productId} className="cart-item-row">
                  <button
                    type="button"
                    className={`cart-check pressable${checked ? " checked" : ""}`}
                    aria-label={checked ? "取消选择" : "选择商品"}
                    aria-pressed={checked}
                    onClick={() => toggleOne(line.productId)}
                  >
                    {checked ? (
                      <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
                        <path
                          d="M2.2 6.3 4.8 8.9 9.8 3.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className="cart-item-main pressable"
                    onClick={() => {
                      if (line.product) navigate(`/product/${line.productId}`);
                      else setEditing(line.productId);
                    }}
                  >
                    {line.product?.image ? (
                      <img className="row-thumb" src={line.product.image} alt={line.product.name} loading="lazy" />
                    ) : (
                      <span className="row-icon">
                        <Icon name="bag" size={18} />
                      </span>
                    )}
                    <span className="row-text">
                      <span className="row-title">
                        {line.product ? productText(line.product, "name") : "这件已下架"}
                      </span>
                      <span className="row-sub">
                        {line.product
                          ? `${catLabel(line.product.category)} · ${line.qty} ${line.product.unit}`
                          : "从口袋里拿掉"}
                      </span>
                    </span>
                    {line.product ? (
                      <span className="row-value">{formatYuan(line.product.price * line.qty)}</span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className="cart-item-edit pressable"
                    aria-label="修改数量"
                    onClick={() => setEditing(line.productId)}
                  >
                    <Icon name="chevron" size={14} className="chevron" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <button type="button" className="primary pressable flow-button" onClick={() => navigate("/shop")}>
            去选购
          </button>
        )}

        {recommended ? (
          <button
            type="button"
            className="glass single pressable cart-rec"
            onClick={() => addToCart(recommended.id)}
          >
            {recommended.image ? (
              <img className="row-thumb" src={recommended.image} alt={recommended.name} loading="lazy" />
            ) : (
              <span className="row-icon">
                <Icon name={iconFor(recommended.category)} size={22} />
              </span>
            )}
            <span className="row-text">
              <span className="row-title">顺手配一只{productText(recommended, "name")}</span>
              <span className="row-sub">
                {productText(recommended, "summary")} · {formatYuan(recommended.price)}
              </span>
            </span>
            <Icon name="plus" size={18} className="chevron" />
          </button>
        ) : null}
      </div>
      {editingLine ? (
        <Sheet title="调整数量" onClose={() => setEditing(null)}>
          <div className="cart-sheet-body">
            <div className="cart-sheet-product">
              {editingLine.product?.image ? (
                <img
                  className="cart-sheet-thumb"
                  src={editingLine.product.image}
                  alt={productText(editingLine.product, "name")}
                />
              ) : (
                <span className="cart-sheet-thumb placeholder">
                  <Icon name="bag" size={22} />
                </span>
              )}
              <div className="cart-sheet-meta">
                <strong className="cart-sheet-name">
                  {editingLine.product ? productText(editingLine.product, "name") : "这件已下架"}
                </strong>
                <span className="cart-sheet-sub">
                  {editingLine.product
                    ? `${catLabel(editingLine.product.category)} · ${editingLine.product.spec}`
                    : "已从目录移除"}
                </span>
                {editingLine.product ? (
                  <span className="cart-sheet-price">
                    {formatYuan(editingLine.product.price * editingLine.qty)}
                  </span>
                ) : null}
              </div>
            </div>

            {editingLine.product ? (
              <div className="cart-sheet-qty-row">
                <span className="cart-sheet-qty-label">购买数量</span>
                <div className="cart-sheet-stepper">
                  <button
                    type="button"
                    className="pressable"
                    aria-label="减少"
                    disabled={editingLine.qty <= 1}
                    onClick={() => setQty(editingLine.productId, editingLine.qty - 1)}
                  >
                    <Icon name="minus" size={16} />
                  </button>
                  <b className="tabular">{editingLine.qty}</b>
                  <button
                    type="button"
                    className="pressable"
                    aria-label="增加"
                    disabled={editingLine.qty >= editingLine.product.stock}
                    onClick={() => setQty(editingLine.productId, editingLine.qty + 1)}
                  >
                    <Icon name="plus" size={16} />
                  </button>
                </div>
              </div>
            ) : null}

            <div className="cart-sheet-actions">
              <button
                type="button"
                className="cart-sheet-remove pressable"
                onClick={() => {
                  setQty(editingLine.productId, 0);
                  setEditing(null);
                }}
              >
                移出口袋
              </button>
              <button type="button" className="cart-sheet-done pressable" onClick={() => setEditing(null)}>
                完成
              </button>
            </div>
          </div>
        </Sheet>
      ) : null}
    </Screen>
  );
}
