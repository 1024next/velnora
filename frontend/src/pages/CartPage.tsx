import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Screen, Sheet, TabBar } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { formatYuan, iconFor } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import { useProductNavigation } from "../lib/productNavigation";
import { categoryNavigation as emptyCategoryLinks } from "../lib/categories";

export function CartPage() {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const { t, unit, catLabel, productText } = useI18n();
  const cart = useShopStore((state) => state.cart);
  const catalog = useShopStore((state) => state.catalog);
  const setQty = useShopStore((state) => state.setQty);
  const addToCart = useShopStore((state) => state.addToCart);
  const [editing, setEditing] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  function goBack() {
    if (window.history.length > 1) navigate(-1);
    else navigate("/shop");
  }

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
      pcWidth="medium"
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
                  <span>{t("cart.copy.all")}</span>
                </button>
                <div className="cart-checkout-right">
                  <span className="cart-checkout-total">
                    {t("cart.total")} <b>{formatYuan(selectedTotal)}</b>
                  </span>
                  <button
                    type="button"
                    className="cart-checkout-btn pressable"
                    disabled={blocked}
                    onClick={() =>
                      navigate("/checkout", { state: { selectedIds: selectedLines.map((line) => line.productId) } })
                    }
                  >
                    {t("cart.checkout")}{selectedCount > 0 ? ` (${selectedCount})` : ""}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
          <TabBar current="cart" />
        </>
      }
    >
      <StickyPageHeader title={t("cart.title")} onBack={goBack} backLabel={t("common.back")} tone="scenic" />
      <div className={lines.length > 0 ? "stack cart-stack" : "cart-empty-layout"}>
        {lines.length > 0 ? (
          <div className="glass panel-list cart-list">
            {lines.map((line) => {
              const checked = selectedSet.has(line.productId);
              const image = line.product?.image || line.image;
              return (
                <div key={line.productId} className={`cart-item-row${line.product ? "" : " unavailable"}`}>
                  <button
                    type="button"
                    className={`cart-check pressable${checked ? " checked" : ""}`}
                    aria-label={checked ? t("cart.copy.deselect") : t("cart.copy.selectItem")}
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
                      if (line.product) openProduct(line.productId);
                      else setEditing(line.productId);
                    }}
                  >
                    {image ? (
                      <span className="cart-item-image">
                        <img className="row-thumb" src={image} alt={line.product ? productText(line.product, "name") : ""} loading="lazy" />
                        {!line.product ? <span className="cart-item-image-overlay" aria-hidden="true" /> : null}
                      </span>
                    ) : (
                      <span className="row-icon">
                        <Icon name="bag" size={18} />
                      </span>
                    )}
                    <span className="row-text">
                      <span className="row-title">
                        {line.product ? productText(line.product, "name") : t("cart.copy.itemUnavailable")}
                      </span>
                      <span className="row-sub">
                        {line.product
                          ? `${catLabel(line.product.category)} · ${line.qty} ${unit(line.product.unit)}`
                          : t("cart.copy.removeFromBag")}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="cart-item-edit pressable"
                    aria-label={t("cart.copy.editQuantity")}
                    onClick={() => setEditing(line.productId)}
                  >
                    {line.product ? <span className="row-value">{formatYuan(line.product.price * line.qty)}</span> : null}
                    <Icon name="chevron" size={14} className="chevron" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <section className="glass cart-empty-hero">
              <div className="cart-empty-emblem">
                <Icon name="bag" size={28} />
              </div>
              <h2>{t("cart.empty")}</h2>
              <p>{t("cart.emptyDesc")}</p>
              <button type="button" className="primary pressable cart-empty-cta" onClick={() => navigate("/shop")}>
                {t("common.goShop")}
                <Icon name="chevron" size={16} />
              </button>
            </section>
            <section className="cart-empty-categories" aria-label={t("cart.copy.exploreCategories")}>
              <div className="section-head">
                <span className="section-label">{t("cart.copy.exploreByCategory")}</span>
              </div>
              <div className="cart-empty-grid">
                {emptyCategoryLinks.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className="glass cart-empty-category pressable"
                    onClick={() => navigate(`/shop/${category.id}`)}
                  >
                    <Icon name={category.icon} size={19} />
                    <span>{catLabel(category.id)}</span>
                    <Icon name="chevron" size={13} className="chevron" />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {recommended ? (
          <button
            type="button"
            className="glass single pressable cart-rec"
            onClick={() => addToCart(recommended.id)}
          >
            {recommended.image ? (
              <img className="row-thumb" src={recommended.image} alt={productText(recommended, "name")} loading="lazy" />
            ) : (
              <span className="row-icon">
                <Icon name={iconFor(recommended.category)} size={22} />
              </span>
            )}
            <span className="row-text">
              <span className="row-title">
                {t("cart.copy.addProductname", { productName: productText(recommended, "name") })}
              </span>
              <span className="row-sub">
                {productText(recommended, "summary")} · {formatYuan(recommended.price)}
              </span>
            </span>
            <Icon name="plus" size={18} className="chevron" />
          </button>
        ) : null}
      </div>
      {editingLine ? (
        <Sheet title={t("cart.copy.editQuantity")} onClose={() => setEditing(null)}>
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
                  {editingLine.product ? productText(editingLine.product, "name") : t("cart.copy.itemUnavailable")}
                </strong>
                <span className="cart-sheet-sub">
                  {editingLine.product
                    ? `${catLabel(editingLine.product.category)} · ${editingLine.product.spec}`
                    : t("cart.copy.removedFromCatalog")}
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
                <span className="cart-sheet-qty-label">{t("cart.copy.quantity")}</span>
                <div className="cart-sheet-stepper">
                  <button
                    type="button"
                    className="pressable"
                    aria-label={t("cart.copy.decrease")}
                    disabled={editingLine.qty <= 1}
                    onClick={() => setQty(editingLine.productId, editingLine.qty - 1)}
                  >
                    <Icon name="minus" size={16} />
                  </button>
                  <b className="tabular">{editingLine.qty}</b>
                  <button
                    type="button"
                    className="pressable"
                    aria-label={t("cart.copy.increase")}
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
                {t("cart.copy.remove")}
              </button>
              <button type="button" className="cart-sheet-done pressable" onClick={() => setEditing(null)}>
                {t("cart.copy.done")}
              </button>
            </div>
          </div>
        </Sheet>
      ) : null}
    </Screen>
  );
}
