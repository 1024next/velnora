import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SmartImage } from "../components/SmartImage";
import { ProductLoadingSkeleton } from "../components/product/ProductLoadingSkeleton";
import { BackToTop, IconButton, LangToggle, Pill, Row, Screen, Sheet, TabBar } from "../components/ui";
import { soldCount } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useProductNavigation } from "../lib/productNavigation";
import { resolveAbsoluteUrl, resolveSiteOrigin, usePageSeo } from "../lib/seo";
import { rememberProducts } from "../lib/productCache";
import { useShopStore } from "../stores/useShopStore";
import type { Category, Product } from "../types/shop";
import { categoryNavigation, homeCategoryLines } from "../lib/categories";
import { couponApi } from "../api";
import { WelcomeCouponModal } from "../components/campaign/WelcomeCouponModal";
import type { CouponCampaign } from "../types/shop";

let savedHomeVisibleCount = 12;

export function HomePage() {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const { pathname, search } = useLocation();
  const isHomeRoute = pathname === "/";
  const { t, locale, setLocale, formatPrice, catLabel, productText } = useI18n();
  const catalog = useShopStore((state) => state.catalog);
  const featuredProducts = useShopStore((state) => state.featuredProducts);
  const unreadNoticeCount = useShopStore((state) => state.token ? state.notices.filter((notice) => !notice.read).length : 0);
  const catalogLoading = useShopStore((state) => state.catalogLoading);
  const catalogLoadingMore = useShopStore((state) => state.catalogLoadingMore);
  const loadMoreProducts = useShopStore((state) => state.loadMoreProducts);
  const catalogHasMore = useShopStore((state) => state.catalogHasMore);
  const token = useShopStore((state) => state.token);
  const products = catalog.products;
  const [studioOpen, setStudioOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(savedHomeVisibleCount);
  const [loadMoreArmed, setLoadMoreArmed] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [welcomeCampaign, setWelcomeCampaign] = useState<CouponCampaign | null>(null);
  const heroTrackRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const welcomeDismissedRef = useRef(false);
  const autoClaimingRef = useRef(false);
  const claimActivityAfterLogin = Number(new URLSearchParams(search).get("activityId") ?? 0);

  useEffect(() => {
    if (!isHomeRoute) return;
    if (token) {
      setWelcomeCampaign(null);
      return;
    }
    if (welcomeDismissedRef.current) return;
    let cancelled = false;
    void couponApi.welcome().then((campaign) => {
      if (cancelled || !campaign.active || campaign.claimed) {
        return;
      }
      setWelcomeCampaign(campaign);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [isHomeRoute, token]);

  useEffect(() => {
    if (!isHomeRoute || !claimActivityAfterLogin || !token || autoClaimingRef.current) return;
    autoClaimingRef.current = true;
    void couponApi.claim(claimActivityAfterLogin, token).then(() => {
      navigate("/", { replace: true });
    }).catch(() => {
      navigate(`/coupons?activityId=${claimActivityAfterLogin}`, { replace: true });
    }).finally(() => {
      autoClaimingRef.current = false;
    });
  }, [claimActivityAfterLogin, isHomeRoute, token, navigate]);

  const featured = featuredProducts[0] ?? products[0];

  const homeSeo = useMemo(() => {
    const shop = catalog.shop;
    const shopName = shop.name || "Velnora";
    const origin = resolveSiteOrigin(shop.siteUrl);
    const defaultTitle = t("home.copy.shopnameIncenseMoxaTeaObjects", { shopName: shopName });
    const defaultDesc = t("home.copy.discoverIncenseMoxaTeaHandcrafted", { shopName: shopName });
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
  }, [t, catalog.shop, featured, locale]);

  usePageSeo(homeSeo);

  useEffect(() => {
    rememberProducts(products);
  }, [products]);

  const featuredSlides = useMemo(() => {
    return featuredProducts.slice(0, 5);
  }, [featuredProducts]);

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
      for (const action of categoryNavigation) {
        const item = buckets[action.id][i];
        if (item) result.push(item);
      }
    }
    return result;
  }, [products]);

  const arrivals = mixedFeed.slice(0, visibleCount);
  const hasMore = visibleCount < mixedFeed.length || catalogHasMore;

  useEffect(() => {
    if (!isHomeRoute) {
      setLoadMoreArmed(false);
      return;
    }
    const armNextPage = () => {
      if (!catalogLoading && !catalogLoadingMore) setLoadMoreArmed(true);
    };
    const armForScrollKey = (event: KeyboardEvent) => {
      if (["ArrowDown", "PageDown", " ", "End"].includes(event.key)) armNextPage();
    };
    window.addEventListener("wheel", armNextPage, { passive: true });
    window.addEventListener("touchmove", armNextPage, { passive: true });
    window.addEventListener("keydown", armForScrollKey);
    return () => {
      window.removeEventListener("wheel", armNextPage);
      window.removeEventListener("touchmove", armNextPage);
      window.removeEventListener("keydown", armForScrollKey);
    };
  }, [catalogLoading, catalogLoadingMore, isHomeRoute]);

  useEffect(() => {
    if (catalogLoading || catalogLoadingMore) setLoadMoreArmed(false);
  }, [catalogLoading, catalogLoadingMore]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!isHomeRoute || !el || !hasMore || !loadMoreArmed || catalogLoading || catalogLoadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setLoadMoreArmed(false);
          if (visibleCount < mixedFeed.length) {
            setVisibleCount((prev) => {
              const next = Math.min(prev + 12, mixedFeed.length);
              savedHomeVisibleCount = next;
              return next;
            });
          } else if (catalogHasMore) {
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
  }, [catalogHasMore, catalogLoading, catalogLoadingMore, hasMore, isHomeRoute, loadMoreArmed, loadMoreProducts, mixedFeed.length, visibleCount]);

  function openSearch() {
    sessionStorage.setItem("velnora-focus-search", "1");
    navigate("/shop");
  }

  return (
    <>
    <Screen tone="scenic" variant="hero" dock={<TabBar current="home" />}>
      <header className="toolbar home-mobile-toolbar">
        <Pill onClick={() => setStudioOpen(true)}>
          {catalog.shop.name} · {t("home.copy.global")}
        </Pill>
        <div className="toolbar-actions">
          <LangToggle />
          <IconButton name="bell" label={t("home.notifications")} badge={unreadNoticeCount} onClick={() => navigate("/notifications")} />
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
                  onClick={(event) => openProduct(item.id, event.currentTarget.querySelector("img"))}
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
                      <span className="home-featured-cta">{t("home.copy.view")}</span>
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
        ) : catalogLoading && featuredProducts.length === 0 ? (
          <div className="glass home-featured-card home-featured-placeholder" aria-hidden="true">
            <div className="product-loading-image" />
            <div className="home-featured-info">
              <span className="product-loading-line product-loading-copy" />
              <span className="product-loading-line product-loading-title" />
              <span className="product-loading-line product-loading-copy" />
            </div>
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
          {categoryNavigation.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`glass action pressable action-${action.id}`}
              onClick={() => navigate(`/shop/${action.id}`)}
            >
              <Icon name={action.icon} size={22} />
              <span className="action-label">
                {homeCategoryLines[action.id][locale].map((line) => <span key={line}>{line}</span>)}
              </span>
            </button>
          ))}
        </div>

        <div>
          {catalogLoading && products.length === 0 ? (
            <ProductLoadingSkeleton
              count={4}
              label={t("home.copy.loadingProducts")}
            />
          ) : (
            <div className="product-grid">
              {arrivals.map((product, index) => (
                <button
                  key={product.id}
                  type="button"
                  className="glass product-card"
                  onClick={(event) => openProduct(product.id, event.currentTarget.querySelector("img"))}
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
                        {t("home.copy.nSold", { n: soldCount(product.id) })}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
          {hasMore ? <div ref={sentinelRef} className="product-load-sentinel" aria-hidden="true" /> : null}
        </div>
      </div>

      {studioOpen ? (
        <Sheet title={t("home.copy.regionCurrency")} onClose={() => setStudioOpen(false)}>
          <div className="sheet-hero">
            <p className="eyebrow">{catalog.shop.name}</p>
            <p className="statement">{t("home.copy.chooseYourRegion")}</p>
            <p className="note">
              {t("home.copy.switchingRegionAutomaticallyUpdatesLanguage")}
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
      {isHomeRoute && !token && welcomeCampaign ? <WelcomeCouponModal campaign={welcomeCampaign} claimed={false} claiming={false} onClaim={() => {
        const activityId = welcomeCampaign.activityId;
        navigate(`/register?activityId=${activityId}`, { state: { from: `/?activityId=${activityId}` } });
      }} onClose={() => {
        welcomeDismissedRef.current = true;
        setWelcomeCampaign(null);
      }} /> : null}
    </>
  );
}
