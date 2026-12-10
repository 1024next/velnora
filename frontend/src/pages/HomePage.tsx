import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SmartImage } from "../components/SmartImage";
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

let savedHomeVisibleCount = 12;

export function HomePage() {
  const navigate = useNavigate();
  const { locale, setLocale, t, L, formatPrice, count, catLabel, productText } = useI18n();
  const catalog = useShopStore((state) => state.catalog);
  const products = catalog.products;
  const [studioOpen, setStudioOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(savedHomeVisibleCount);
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
          setVisibleCount((prev) => {
            const next = Math.min(prev + 12, mixedFeed.length);
            savedHomeVisibleCount = next;
            return next;
          });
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
          {catalog.shop.name} · {L("中国", "Global", "Việt Nam")}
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
                  <SmartImage
                    className="home-featured-img"
                    src={item.image}
                    alt={productText(item, "name")}
                    width={152}
                    height={152}
                    loading="eager"
                  />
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
                      <span className="home-featured-price">{formatPrice(item.price)}</span>
                      <span className="home-featured-cta">{L("去看看", "View", "Xem ngay")}</span>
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
                <SmartImage className="product-card-img" src={product.image} alt={productText(product, "name")} />
                <div className="product-card-body">
                  <h3 className="product-card-name">{productText(product, "name")}</h3>
                  <p className="product-card-sub">
                    {catLabel(product.category)} · {productText(product, "summary")}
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
        </div>

        <div>
          <div className="section-head">
            <SectionLabel>{t("home.trending")}</SectionLabel>
          </div>
          <div className="product-grid">
            {arrivals.map((product) => (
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
          <div ref={sentinelRef} style={{ padding: "14px 0 4px", textAlign: "center" }}>
            <p className="note" style={{ margin: 0 }}>
              {hasMore
                ? L(
                    `下滑加载更多 · 已显示 ${arrivals.length} / ${count(mixedFeed.length, "item")}`,
                    `Scroll for more · ${arrivals.length} / ${count(mixedFeed.length, "item")}`,
                    `Kéo để xem thêm · ${arrivals.length} / ${count(mixedFeed.length, "item")}`,
                  )
                : L(
                    `已显示全部 ${count(products.length, "item")}`,
                    `Showing all ${count(products.length, "item")}`,
                    `Đã hiển thị tất cả ${count(products.length, "item")}`,
                  )}
            </p>
          </div>
        </div>

        <button type="button" className="glass single pressable" onClick={() => setStudioOpen(true)}>
          <span className="row-icon">
            <Icon name="globe" size={22} />
          </span>
          <span className="row-text">
            <span className="row-title">
              {L("全球直发 · 多币种结算", "Global Shipping · Multi-Currency", "Giao hàng quốc tế · Đa tiền tệ")}
            </span>
            <span className="row-sub">
              {L("支持中国、国际及越南地区配送", "Shipping across China, Global & Vietnam", "Hỗ trợ giao hàng Trung Quốc, Quốc tế & Việt Nam")}
            </span>
          </span>
          <Icon name="chevron" size={13} className="chevron" />
        </button>
      </div>

      {studioOpen ? (
        <Sheet title={L("国家与地区", "Region & Currency", "Quốc gia & Tiền tệ")} onClose={() => setStudioOpen(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">{catalog.shop.name}</p>
            <p className="statement">{L("选择国家 / 地区", "Choose your region", "Chọn quốc gia / khu vực")}</p>
            <p className="note">
              {L(
                "切换地区将自动同步界面语言与结算货币",
                "Switching region automatically updates language and currency",
                "Đổi khu vực sẽ tự động đồng bộ ngôn ngữ và đơn vị tiền tệ",
              )}
            </p>
          </div>
          <div className="glass panel-list">
            <Row
              icon={locale === "zh" ? "check" : "globe"}
              title="中国 (China)"
              sub="简体中文 · ¥ CNY"
              current={locale === "zh"}
              onClick={() => {
                setLocale("zh");
                setStudioOpen(false);
              }}
            />
            <Row
              icon={locale === "en" ? "check" : "globe"}
              title="United States / Global"
              sub="English · $ USD"
              current={locale === "en"}
              onClick={() => {
                setLocale("en");
                setStudioOpen(false);
              }}
            />
            <Row
              icon={locale === "vi" ? "check" : "globe"}
              title="Việt Nam"
              sub="Tiếng Việt · ₫ VND"
              current={locale === "vi"}
              onClick={() => {
                setLocale("vi");
                setStudioOpen(false);
              }}
            />
          </div>
        </Sheet>
      ) : null}
    </Screen>
  );
}
