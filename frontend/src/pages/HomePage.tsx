import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, LangToggle, Pill, Row, Screen, SectionLabel, Sheet, TabBar } from "../components/ui";
import { soldCount } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";
import type { Category, Product } from "../types/shop";

const actions: Array<{ id: Category; label: string; icon: string }> = [
  { id: "incense", label: "线香", icon: "incense" },
  { id: "vessel", label: "器物", icon: "vessel" },
  { id: "textile", label: "织物", icon: "textile" },
  { id: "candle", label: "烛火", icon: "flame" },
];

export function HomePage() {
  const navigate = useNavigate();
  const { locale, t, catLabel, productText } = useI18n();
  const catalog = useShopStore((state) => state.catalog);
  const products = catalog.products;
  const [studioOpen, setStudioOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);
  const [heroIndex, setHeroIndex] = useState(0);
  const heroTrackRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const featured = products.find((product) => product.featured) ?? products[0];

  const featuredSlides = useMemo(() => {
    const slides: Product[] = [];
    if (featured) slides.push(featured);
    for (const p of products) {
      if (slides.length >= 3) break;
      if (slides.some((s) => s.id === p.id || s.category === p.category)) continue;
      if (p.stock > 0) slides.push(p);
    }
    return slides;
  }, [featured, products]);

  const picks = useMemo(() => {
    const picked: Product[] = [];
    for (const action of actions) {
      const candidate = products.find((p) => p.category === action.id && p.id !== featured?.id);
      if (candidate) picked.push(candidate);
    }
    return picked;
  }, [featured?.id, products]);

  const mixedFeed = useMemo(() => {
    const pickIds = new Set(picks.map((p) => p.id));
    const buckets: Record<Category, Product[]> = {
      incense: [],
      vessel: [],
      textile: [],
      candle: [],
    };
    for (const p of products) {
      if (pickIds.has(p.id)) continue;
      buckets[p.category]?.push(p);
    }
    const result: Product[] = [];
    const maxLen = Math.max(
      buckets.incense.length,
      buckets.vessel.length,
      buckets.textile.length,
      buckets.candle.length,
    );
    for (let i = 0; i < maxLen; i += 1) {
      for (const action of actions) {
        const item = buckets[action.id][i];
        if (item) result.push(item);
      }
    }
    return result;
  }, [picks, products]);

  const arrivals = mixedFeed.slice(0, visibleCount);
  const hasMore = visibleCount < mixedFeed.length;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((count) => Math.min(count + 12, mixedFeed.length));
        }
      },
      { rootMargin: "220px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, mixedFeed.length]);

  function openSearch() {
    sessionStorage.setItem("velnora-focus-search", "1");
    navigate("/shop");
  }

  return (
    <Screen tone="scenic" variant="hero" dock={<TabBar current="home" />}>
      <header className="toolbar home-mobile-toolbar" style={{ marginBottom: 14 }}>
        <Pill onClick={() => setStudioOpen(true)}>
          {catalog.shop.name} · {catalog.shop.place}
        </Pill>
        <div className="toolbar-actions">
          <LangToggle />
          <IconButton name="bell" label={t("home.notifications")} onClick={() => navigate("/notifications")} />
        </div>
      </header>

      <div className="stack">
        {featuredSlides.length > 0 ? (
          <div className="home-featured-wrap">
            <div
              ref={heroTrackRef}
              className="home-featured-track"
              onScroll={() => {
                const el = heroTrackRef.current;
                if (!el || el.clientWidth <= 0) return;
                const idx = Math.round(el.scrollLeft / el.clientWidth);
                if (idx !== heroIndex) setHeroIndex(idx);
              }}
            >
              {featuredSlides.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="glass home-featured-card pressable"
                  onClick={() => navigate(`/product/${item.id}`)}
                >
                  {item.image ? (
                    <img
                      className="home-featured-img"
                      src={item.image}
                      alt={productText(item, "name")}
                      loading="eager"
                    />
                  ) : null}
                  <div className="home-featured-info">
                    <span className="home-featured-badge">
                      {t("home.featuredBadge")} · {productText(item, "series")}
                    </span>
                    <h2 className="home-featured-name">{productText(item, "name")}</h2>
                    <p className="home-featured-desc">
                      {productText(item, "summary")}
                      {productText(item, "note") ? ` · ${productText(item, "note")}` : ""}
                    </p>
                    <div className="home-featured-foot">
                      <span className="home-featured-price">
                        <small>¥</small>
                        {item.price}
                      </span>
                      <span className="home-featured-cta">{locale === "en" ? "View" : "去看看"}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            {featuredSlides.length > 1 ? (
              <div className="home-featured-dots" role="tablist" aria-label="Featured products">
                {featuredSlides.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={productText(item, "name")}
                    className={`home-featured-dot${idx === heroIndex ? " active" : ""}`}
                    onClick={() => {
                      setHeroIndex(idx);
                      const el = heroTrackRef.current;
                      if (el) el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
                    }}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        <button type="button" className="glass search pressable" style={{ marginBottom: 0 }} onClick={openSearch}>
          <Icon name="search" size={16} />
          <span style={{ color: "var(--ink-3)", fontSize: "15px" }}>{t("home.searchPlaceholder")}</span>
        </button>

        <div className="actions">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className="glass action pressable"
              onClick={() => navigate(`/shop/${action.id}`)}
            >
              <Icon name={action.icon} size={22} />
              <span>{catLabel(action.id)}</span>
            </button>
          ))}
        </div>

        <div>
          <div className="section-head">
            <SectionLabel>{t("home.picks")}</SectionLabel>
          </div>
          <div className="product-grid">
            {picks.map((product) => (
              <button
                key={product.id}
                type="button"
                className="glass product-card pressable"
                onClick={() => navigate(`/product/${product.id}`)}
              >
                {product.image ? (
                  <img className="product-card-img" src={product.image} alt={product.name} loading="lazy" />
                ) : null}
                <div className="product-card-body">
                  <h3 className="product-card-name">{productText(product, "name")}</h3>
                  <p className="product-card-sub">
                    {catLabel(product.category)} · {productText(product, "summary")}
                  </p>
                  <div className="product-card-foot">
                    <span className="product-card-price">
                      <small>¥</small>
                      {product.price}
                    </span>
                    <span className="product-card-stock">
                      {locale === "en" ? `${soldCount(product.id)} sold` : `已售 ${soldCount(product.id)}`}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="section-head">
            <SectionLabel>热销与新品</SectionLabel>
          </div>
          <div className="product-grid">
            {arrivals.map((product) => (
              <button
                key={product.id}
                type="button"
                className="glass product-card pressable"
                onClick={() => navigate(`/product/${product.id}`)}
              >
                {product.image ? (
                  <img className="product-card-img" src={product.image} alt={product.name} loading="lazy" />
                ) : null}
                <div className="product-card-body">
                  <h3 className="product-card-name">{productText(product, "name")}</h3>
                  <p className="product-card-sub">
                    <span style={product.featured ? { color: "var(--amber)", fontWeight: 600 } : undefined}>
                      {product.featured ? (locale === "en" ? "Featured" : "今日主推") : catLabel(product.category)}
                    </span>{" "}
                    · {productText(product, "summary")}
                  </p>
                  <div className="product-card-foot">
                    <span className="product-card-price">
                      <small>¥</small>
                      {product.price}
                    </span>
                    <span className="product-card-stock">
                      {locale === "en" ? `${soldCount(product.id)} sold` : `已售 ${soldCount(product.id)}`}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <div ref={sentinelRef} style={{ padding: "14px 0 4px", textAlign: "center" }}>
            <p className="note" style={{ margin: 0 }}>
              {hasMore
                ? `下滑加载更多 · 已显示 ${arrivals.length} / ${mixedFeed.length} 件`
                : `已显示全部 ${products.length} 件商品`}
            </p>
          </div>
        </div>

        <button type="button" className="glass single pressable" onClick={() => setStudioOpen(true)}>
          <span className="row-icon">
            <Icon name="bag" size={22} />
          </span>
          <span className="row-text">
            <span className="row-title">工作室现货直发</span>
            <span className="row-sub">{catalog.shop.shipNote}</span>
          </span>
          <Icon name="chevron" size={13} className="chevron" />
        </button>
      </div>

      {studioOpen ? (
        <Sheet title="工作室" onClose={() => setStudioOpen(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">{catalog.shop.name}</p>
            <p className="statement">{catalog.shop.place}工作室</p>
            <p className="note">{catalog.shop.address}</p>
          </div>
          <div className="glass panel-list">
            <Row icon="sun" title="现在开着" sub={catalog.shop.hours} current />
            <Row icon="arrow" title="地址" sub={catalog.shop.address} />
            <Row icon="bag" title="寄出" sub={catalog.shop.shipNote} />
          </div>
        </Sheet>
      ) : null}
    </Screen>
  );
}
