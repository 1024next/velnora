import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { preloadRoute } from "../app/router";
import { Icon } from "../components/Icon";
import { SmartImage } from "../components/SmartImage";
import { BackToTop, IconButton, LangToggle, Pill, Row, Screen, Sheet, TabBar } from "../components/ui";
import { soldCount } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { resolveAbsoluteUrl, resolveSiteOrigin, usePageSeo } from "../lib/seo";
import { rememberProducts } from "../lib/productCache";
import { useShopStore } from "../stores/useShopStore";
import type { Category, Product } from "../types/shop";

const actions: Array<{ id: Category; icon: string }> = [
  { id: "scent", icon: "incense" },
  { id: "tea", icon: "vessel" },
  { id: "tableware", icon: "shelf" },
  { id: "textile", icon: "home" },
];

const categoryCardLines: Record<Category, Record<"zh" | "en" | "vi", [string, string]>> = {
  scent: { zh: ["香品", "艾草"], en: ["Incense", "Moxa"], vi: ["Hương liệu", "ngải cứu"] },
  tea: { zh: ["茶叶", "饮品"], en: ["Tea", "Drinks"], vi: ["Trà", "đồ uống"] },
  tableware: { zh: ["茶器", "香具"], en: ["Tea Ware", "Incense"], vi: ["Đồ trà", "Đồ hương"] },
  textile: { zh: ["家居", "布艺"], en: ["Home", "Textiles"], vi: ["Vải vóc", "gia dụng"] },
};

let savedHomeVisibleCount = 12;

export function HomePage() {
  const navigate = useNavigate();
  const { locale, setLocale, t, L, formatPrice, count, catLabel, productText } = useI18n();
  const catalog = useShopStore((state) => state.catalog);
  const loadMoreProducts = useShopStore((state) => state.loadMoreProducts);
  const products = catalog.products;
  const [studioOpen, setStudioOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(savedHomeVisibleCount);
  const [heroIndex, setHeroIndex] = useState(0);
  const heroTrackRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const featured = products.find((product) => product.featured) ?? products[0];

  const homeSeo = useMemo(() => {
    const shop = catalog.shop;
    const shopName = shop.name || "Velnora";
    const origin = resolveSiteOrigin(shop.siteUrl);
    const defaultTitle = L(
      `${shopName} — 香品与艾草、茶与饮、器物、织物与家居生活馆`,
      `${shopName} — Incense & Moxa, Tea, Objects & Home Goods`,
      `${shopName} — Hương liệu & ngải cứu, trà, đồ dùng và gia dụng`,
    );
    const defaultDesc = L(
      `${shopName} 甄选香品与艾草、茶与饮、手作器物、织物与家居好物，支持全球直邮与多币种结算。`,
      `Discover incense, moxa, tea, handcrafted objects, textiles, and home goods at ${shopName}. Worldwide shipping.`,
      `Khám phá hương liệu, ngải cứu, trà, đồ thủ công, vải vóc và gia dụng tại ${shopName}. Giao hàng toàn cầu.`,
    );
    const title = locale === "zh" && shop.seoTitle ? shop.seoTitle : defaultTitle;
    const description = locale === "zh" && shop.seoDescription ? shop.seoDescription : defaultDesc;
    const cover = featured?.images?.[0] || featured?.image;

    return {
      title,
      description,
      keywords: shop.seoKeywords || "Velnora, 香品, 艾草, 艾灸, 茶叶, 手作器物, 家居, incense, moxa, tea, home goods",
      canonicalPath: "/",
      siteUrl: shop.siteUrl,
      ogType: "website" as const,
      image: cover ? resolveAbsoluteUrl(origin, cover) : undefined,
      locale,
      jsonLd: [
        {
          "@type": "Organization",
          name: shopName,
          url: `${origin}/`,
        },
        {
          "@type": "WebSite",
          name: shopName,
          url: `${origin}/`,
        },
      ],
    };
  }, [L, catalog.shop, featured, locale]);

  usePageSeo(homeSeo);

  useEffect(() => {
    rememberProducts(products);
  }, [products]);

  const featuredSlides = useMemo(() => {
    return products.filter((product) => product.featured).slice(0, 5);
  }, [products]);

  const mixedFeed = useMemo(() => {
    const buckets: Record<Category, Product[]> = {
      scent: [],
      tea: [],
      tableware: [],
      textile: [],
    };
    for (const p of products) {
      if (p.featured) continue;
      buckets[p.category]?.push(p);
    }
    const result: Product[] = [];
    const maxLen = Math.max(
      buckets.scent.length,
      buckets.tea.length,
      buckets.tableware.length,
      buckets.textile.length,
    );
    for (let i = 0; i < maxLen; i += 1) {
      for (const action of actions) {
        const item = buckets[action.id][i];
        if (item) result.push(item);
      }
    }
    return result;
  }, [products]);

  const arrivals = mixedFeed.slice(0, visibleCount);
  const hasMore = visibleCount < mixedFeed.length || catalog.hasMore === true;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (visibleCount < mixedFeed.length) {
            setVisibleCount((prev) => {
              const next = Math.min(prev + 12, mixedFeed.length);
              savedHomeVisibleCount = next;
              return next;
            });
          } else if (catalog.hasMore) {
            void loadMoreProducts().then(() => {
              setVisibleCount((prev) => {
                const next = prev + 12;
                savedHomeVisibleCount = next;
                return next;
              });
            });
          }
        }
      },
      { rootMargin: "220px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [catalog.hasMore, hasMore, loadMoreProducts, mixedFeed.length, visibleCount]);

  function openSearch() {
    sessionStorage.setItem("velnora-focus-search", "1");
    navigate("/shop");
  }

  return (
    <Screen tone="scenic" variant="hero" dock={<TabBar current="home" />}>
      <header className="toolbar home-mobile-toolbar">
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
              {featuredSlides.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className="glass home-featured-card"
                  onMouseEnter={() => preloadRoute("/product")}
                  onTouchStart={() => preloadRoute("/product")}
                  onClick={() => navigate(`/product/${item.id}`)}
                >
                  <SmartImage
                    className="home-featured-img"
                    src={item.image}
                    alt={productText(item, "name")}
                    width={152}
                    height={152}
                    loading={idx === 0 ? "eager" : "lazy"}
                    fetchPriority={idx === 0 ? "high" : "auto"}
                    sizes="152px"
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
              <div className="home-featured-dots" role="group" aria-label="Featured products">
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
          <span
            style={{
              color: "var(--ink-3)",
              fontSize: "15px",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              minWidth: 0,
              flex: 1,
              textAlign: "left",
            }}
          >
            {t("home.searchPlaceholder")}
          </span>
        </button>

        <div className="actions">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`glass action pressable action-${action.id}`}
              onClick={() => navigate(`/shop/${action.id}`)}
            >
              <Icon name={action.icon} size={22} />
              <span className="action-label">
                {categoryCardLines[action.id][locale].map((line) => <span key={line}>{line}</span>)}
              </span>
            </button>
          ))}
        </div>

        <div>
          <div className="product-grid">
            {arrivals.map((product, index) => (
              <button
                key={product.id}
                type="button"
                className="glass product-card"
                onMouseEnter={() => preloadRoute("/product")}
                onTouchStart={() => preloadRoute("/product")}
                onClick={() => navigate(`/product/${product.id}`)}
              >
                <SmartImage
                  className="product-card-img"
                  src={product.image}
                  alt={productText(product, "name")}
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  sizes="(max-width: 700px) 50vw, 400px"
                />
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
          <div ref={sentinelRef} style={{ padding: "14px 0 4px", textAlign: "center" }}>
            <p className="note" style={{ margin: 0 }}>
              {hasMore
                ? L(
                    `下滑加载更多 · 已显示 ${arrivals.length} / ${count(mixedFeed.length, "item")}`,
                    `Scroll for more · ${arrivals.length} / ${count(mixedFeed.length, "item")}`,
                    `Kéo để xem thêm · ${arrivals.length} / ${count(mixedFeed.length, "item")}`,
                  )
                : L(
                    `已显示全部 ${count(mixedFeed.length, "item")}`,
                    `Showing all ${count(mixedFeed.length, "item")}`,
                    `Đã hiển thị tất cả ${count(mixedFeed.length, "item")}`,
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
      <BackToTop />
    </Screen>
  );
}
