import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SmartImage } from "../components/SmartImage";
import { Screen, TabBar } from "../components/ui";
import { soldCount } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import type { Category } from "../types/shop";

const groups: Array<{ id: Category; label: string }> = [
  { id: "incense", label: "线香" },
  { id: "vessel", label: "器物" },
  { id: "textile", label: "织物" },
  { id: "candle", label: "烛火" },
];

type SortKey = "default" | "price-asc" | "stock-desc";
type ViewMode = "grid" | "list";

export function ShopPage() {
  const navigate = useNavigate();
  const { category } = useParams();
  const { t, L, formatPrice, count, catLabel, productText } = useI18n();
  const products = useShopStore((state) => state.catalog.products);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("default");
  const [view, setView] = useState<ViewMode>("grid");
  const [visibleCount, setVisibleCount] = useState(16);
  const inputRef = useRef<HTMLInputElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const needle = query.trim();

  const activeCategory: "all" | Category =
    category && groups.some((g) => g.id === category) ? (category as Category) : "all";

  const visible = useMemo(() => {
    const filtered = products.filter((product) => {
      if (activeCategory !== "all" && product.category !== activeCategory) return false;
      if (!needle) return true;
      return `${product.name}${product.note}${product.scent ?? ""}${product.categoryLabel}${product.series}`.includes(needle);
    });
    if (sort === "price-asc") return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === "stock-desc") return [...filtered].sort((a, b) => b.stock - a.stock);
    return filtered;
  }, [activeCategory, needle, products, sort]);

  useEffect(() => {
    setVisibleCount(16);
  }, [activeCategory, needle, sort]);

  const shown = visible.slice(0, visibleCount);
  const hasMore = visibleCount < visible.length;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((count) => Math.min(count + 16, visible.length));
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, visible.length]);

  useEffect(() => {
    if (sessionStorage.getItem("velnora-focus-search") !== "1") return;
    sessionStorage.removeItem("velnora-focus-search");
    inputRef.current?.focus();
  }, [category]);

  return (
    <Screen tone="quiet" variant="list" dock={<TabBar current="shop" />}>
      <h1 className="large-title">{t("shop.title")}</h1>
      <div className="segment" role="tablist" aria-label={L("分类", "Categories", "Danh mục")}>
        <button
          type="button"
          className={activeCategory === "all" ? "active" : undefined}
          onClick={() => navigate("/shop")}
        >
          {t("common.all")}
        </button>
        {groups.map((group) => (
          <button
            key={group.id}
            type="button"
            className={activeCategory === group.id ? "active" : undefined}
            onClick={() => navigate(`/shop/${group.id}`)}
          >
            {catLabel(group.id)}
          </button>
        ))}
      </div>

      <label className="glass search">
        <Icon name="search" size={16} />
        <input
          ref={inputRef}
          value={query}
          placeholder={t("shop.searchPlaceholder")}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      <div className="filter-bar">
        <div className="chips" role="group" aria-label={L("排序", "Sort", "Sắp xếp")}>
          <button type="button" className={sort === "default" ? "chip active" : "chip"} onClick={() => setSort("default")}>
            {t("shop.sortDefault")}
          </button>
          <button type="button" className={sort === "price-asc" ? "chip active" : "chip"} onClick={() => setSort("price-asc")}>
            {t("shop.sortPriceAsc")}
          </button>
          <button type="button" className={sort === "stock-desc" ? "chip active" : "chip"} onClick={() => setSort("stock-desc")}>
            {t("shop.sortStock")}
          </button>
        </div>
        <button
          type="button"
          className="view-toggle pressable"
          aria-label={view === "grid" ? t("shop.viewList") : t("shop.viewGrid")}
          onClick={() => setView((prev) => (prev === "grid" ? "list" : "grid"))}
        >
          <Icon name={view === "grid" ? "list" : "grid"} size={16} />
        </button>
      </div>

      {visible.length === 0 ? <p className="note empty-copy">{t("shop.empty")}</p> : null}

      {shown.length > 0 && view === "grid" ? (
        <div className="product-grid">
          {shown.map((product) => (
            <button
              key={product.id}
              type="button"
              className="glass product-card pressable"
              onClick={() => navigate(`/product/${product.id}`)}
            >
              <SmartImage className="product-card-img" src={product.image} alt={productText(product, "name")} />
              <div className="product-card-body">
                <h3 className="product-card-name">{productText(product, "name")}</h3>
                <p className="product-card-sub">
                  <span style={product.featured ? { color: "var(--amber)", fontWeight: 600 } : undefined}>
                    {product.featured ? L("今日主推", "Featured", "Nổi bật") : catLabel(product.category)}
                  </span>{" "}
                  · {productText(product, "summary")}
                </p>
                <div className="product-card-foot">
                  <span className="product-card-price">{formatPrice(product.price)}</span>
                  <span className="product-card-stock">
                    {L(`已售 ${soldCount(product.id)}`, `${soldCount(product.id)} sold`, `Đã bán ${soldCount(product.id)}`)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {shown.length > 0 && view === "list" ? (
        <div className="product-list">
          {shown.map((product) => (
            <button
              key={product.id}
              type="button"
              className="glass product-list-card pressable"
              onClick={() => navigate(`/product/${product.id}`)}
            >
              <SmartImage className="product-list-img" src={product.image} alt={productText(product, "name")} width={108} height={108} />
              <div className="product-list-body">
                <h3 className="product-list-title">{productText(product, "name")}</h3>
                <p className="product-list-meta">
                  {productText(product, "summary")} · {productText(product, "note")}
                </p>
                <div className="product-list-tags">
                  <span className="product-list-tag">{catLabel(product.category)}</span>
                  {product.origin ? <span className="product-list-tag">{product.origin}</span> : null}
                  {product.featured ? (
                    <span className="product-list-tag" style={{ color: "var(--amber)", fontWeight: 600 }}>
                      {L("今日主推", "Featured", "Nổi bật")}
                    </span>
                  ) : null}
                </div>
                <div className="product-list-foot">
                  <span className="product-list-price">{formatPrice(product.price)}</span>
                  <span className="product-list-stock">
                    {L(`已售 ${soldCount(product.id)}`, `${soldCount(product.id)} sold`, `Đã bán ${soldCount(product.id)}`)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {visible.length > 0 ? (
        <div ref={sentinelRef} style={{ padding: "14px 0 4px", textAlign: "center" }}>
          <p className="note" style={{ margin: 0 }}>
            {hasMore
              ? L(
                  `下滑加载更多 · 已显示 ${shown.length} / ${count(visible.length, "item")}`,
                  `Scroll for more · ${shown.length} / ${count(visible.length, "item")}`,
                  `Kéo để xem thêm · ${shown.length} / ${count(visible.length, "item")}`,
                )
              : L(
                  `已显示全部 ${count(visible.length, "item")}`,
                  `Showing all ${count(visible.length, "item")}`,
                  `Đã hiển thị tất cả ${count(visible.length, "item")}`,
                )}
          </p>
        </div>
      ) : null}
    </Screen>
  );
}
