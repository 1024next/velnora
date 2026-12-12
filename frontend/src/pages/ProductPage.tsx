import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { ProductGallery } from "../components/product/ProductGallery";
import { ProductLightbox } from "../components/product/ProductLightbox";
import { SmartImage } from "../components/SmartImage";
import { BackToTop, LoadingMark, Row, Screen, SectionLabel, Sheet } from "../components/ui";
import { StickyPageHeader } from "../components/StickyPageHeader";
import { reviewApi } from "../api";
import { useI18n } from "../lib/i18n";
import { resolveAbsoluteUrl, resolveSiteOrigin, usePageSeo } from "../lib/seo";
import { rememberedProduct } from "../lib/productCache";
import { useShopStore } from "../stores/useShopStore";
import type { Review } from "../types/shop";
import { productSections, type ProductSection } from "../types/product";
import { useProductNavigation } from "../lib/productNavigation";
import { getPageScroller, getPageScrollY } from "../lib/pageScroll";

export function ProductPage({ onClose }: { onClose?: () => void } = {}) {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const { id = "" } = useParams();
  const { t, locale, formatPrice, count, unit, catLabel, productText } = useI18n();
  const shop = useShopStore((state) => state.catalog.shop);
  const products = useShopStore((state) => state.catalog.products);
  const cart = useShopStore((state) => state.cart);
  const favorites = useShopStore((state) => state.favorites);
  const token = useShopStore((state) => state.token);
  const addToCart = useShopStore((state) => state.addToCart);
  const toggleFavorite = useShopStore((state) => state.toggleFavorite);
  const ensureProduct = useShopStore((state) => state.ensureProduct);

  const storedProduct = products.find((item) => item.id === id);
  const product = storedProduct ?? rememberedProduct(id);
  const [lookupSettled, setLookupSettled] = useState(false);

  useEffect(() => {
    if (!id || storedProduct) return;
    let active = true;
    setLookupSettled(false);
    void ensureProduct(id).finally(() => {
      if (active) setLookupSettled(true);
    });
    return () => {
      active = false;
    };
  }, [ensureProduct, id, storedProduct]);
  const pair = products.find((item) => item.id === product?.pairsWith);
  const [copied, setCopied] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [activeTab, setActiveTab] = useState<ProductSection>("goods");
  const reviewsRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewPending, setReviewPending] = useState(false);
  const [reviewError, setReviewError] = useState("");
  // null while loading; otherwise ok | login | not_purchased | not_received
  const [eligibility, setEligibility] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    reviewApi.list(id)
      .then((data) => {
        if (active && Array.isArray(data)) setReviews(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    if (!token) {
      setEligibility("login");
      return;
    }
    setEligibility(null);
    reviewApi.eligibility(id, token)
      .then((data) => {
        if (active) setEligibility(data.reason ?? "login");
      })
      .catch(() => {
        if (active) setEligibility("not_purchased");
      });
    return () => {
      active = false;
    };
  }, [id, token]);

  async function submitReview() {
    if (!reviewText.trim() || !product || !token) return;
    setReviewPending(true);
    setReviewError("");
    try {
      const data = await reviewApi.create(product.id, reviewRating, reviewText.trim(), token);
      setReviews((prev) => [data, ...prev]);
      setReviewText("");
      setReviewRating(5);
      setReviewOpen(false);
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : t("product.copy.networkErrorPleaseRetry"));
    } finally {
      setReviewPending(false);
    }
  }

  const reviewButton = (() => {
    if (eligibility === "ok") {
      return { label: t("product.copy.writeAReview"), disabled: false, onClick: () => setReviewOpen(true) };
    }
    if (eligibility === "login") {
      return {
        label: t("product.copy.logInToReview"),
        disabled: false,
        onClick: () => navigate("/login", { state: { from: `/product/${id}` } }),
      };
    }
    if (eligibility === "not_received") {
      return {
        label: t("product.copy.reviewAfterReceipt"),
        disabled: true,
        onClick: () => {},
      };
    }
    return {
      label: eligibility === null ? t("product.copy.writeAReview") : t("product.copy.buyToReview"),
      disabled: eligibility !== null,
      onClick: () => {},
    };
  })();

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : "5.0";

  const gallery = useMemo(() => {
    if (!product) return [];
    if (product.images && product.images.length > 0) return product.images;
    if (product.image) return [product.image];
    return [];
  }, [product]);

  const productSeo = useMemo(() => {
    const shopName = shop.name || "Velnora";
    if (!product) {
      return {
        title: `${t("product.notFound")} — ${shopName}`,
        description: t("product.notFoundDesc"),
        noindex: true,
        locale,
        siteUrl: shop.siteUrl,
      };
    }
    const origin = resolveSiteOrigin(shop.siteUrl);
    const localizedName = productText(product, "name");
    const localizedSeries = productText(product, "series");
    const localizedSummary = productText(product, "summary");
    const localizedNote = productText(product, "note");
    const localizedCat = catLabel(product.category);
    const productPath = `/product/${product.id}`;
    const productUrl = resolveAbsoluteUrl(origin, productPath);
    const galleryAbs = gallery.map((u) => resolveAbsoluteUrl(origin, u)).filter(Boolean);

    const priceCurrency = locale === "en" ? "USD" : locale === "vi" ? "VND" : "CNY";
    const priceAmount =
      locale === "en"
        ? (product.price / 7.2).toFixed(2)
        : locale === "vi"
          ? String(Math.round((product.price * 3500) / 1000) * 1000)
          : String(product.price);

    const title =
      product.seoTitle?.trim() ||
      `${[localizedName, localizedSeries || localizedCat].filter(Boolean).join(" · ")} — ${shopName}`;
    const description =
      product.seoDescription?.trim() ||
      [localizedSummary, localizedNote, product.scent, product.spec, product.origin].filter(Boolean).join(" · ") ||
      shop.seoDescription ||
      localizedName;
    const keywords =
      product.seoKeywords?.trim() ||
      [localizedName, localizedCat, localizedSeries, product.scent, product.origin, shopName].filter(Boolean).join(", ");

    const productSchema: Record<string, unknown> = {
      "@type": "Product",
      name: localizedName,
      description,
      sku: product.id,
      category: localizedCat,
      brand: { "@type": "Brand", name: shopName },
      offers: {
        "@type": "Offer",
        url: productUrl,
        priceCurrency,
        price: priceAmount,
        availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
      },
    };
    if (galleryAbs.length > 0) {
      productSchema.image = galleryAbs;
    }
    if (reviews.length > 0) {
      productSchema.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: avgRating,
        reviewCount: reviews.length,
        bestRating: "5",
        worstRating: "1",
      };
      productSchema.review = reviews.slice(0, 10).map((r) => ({
        "@type": "Review",
        author: { "@type": "Person", name: r.author || "Customer" },
        datePublished: r.createdAt,
        reviewBody: r.content,
        reviewRating: {
          "@type": "Rating",
          ratingValue: String(r.rating),
          bestRating: "5",
          worstRating: "1",
        },
      }));
    }

    const breadcrumbSchema: Record<string, unknown> = {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t("tab.home"), item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: t("tab.shop"), item: `${origin}/shop` },
        { "@type": "ListItem", position: 3, name: localizedCat, item: `${origin}/shop/${product.category}` },
        { "@type": "ListItem", position: 4, name: localizedName, item: productUrl },
      ],
    };

    return {
      title,
      description,
      keywords,
      canonicalPath: productPath,
      siteUrl: shop.siteUrl,
      ogType: "product" as const,
      image: galleryAbs[0],
      locale,
      priceAmount,
      priceCurrency,
      jsonLd: [productSchema, breadcrumbSchema],
    };
  }, [avgRating, catLabel, gallery, locale, product, productText, reviews, shop.name, shop.seoDescription, shop.siteUrl, t]);

  usePageSeo(productSeo);

  const inCart = cart.find((line) => line.productId === id)?.qty ?? 0;
  const cartTotalCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const canAdd = Boolean(product && product.stock > inCart);

  useEffect(() => {
    const scroller = getPageScroller();
    const onScroll = () => {
      const y = getPageScrollY(scroller);
      setScrolled(y > 120);
      const detailTop = detailRef.current?.getBoundingClientRect().top ?? Infinity;
      const reviewsTop = reviewsRef.current?.getBoundingClientRect().top ?? Infinity;
      if (detailTop <= 110) setActiveTab("detail");
      else if (reviewsTop <= 110) setActiveTab("reviews");
      else setActiveTab("goods");
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);

  function scrollToSection(tab: ProductSection) {
    setActiveTab(tab);
    const scroller = getPageScroller();
    if (tab === "goods") {
      scroller.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = tab === "reviews" ? reviewsRef.current : detailRef.current;
    if (target) {
      const top = target.getBoundingClientRect().top + getPageScrollY(scroller) - 64;
      scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }

  const goBack = () => {
    if (onClose) {
      onClose();
      return;
    }
    if (window.history.length > 1) navigate(-1);
    else navigate("/shop");
  };

  function handleAdd() {
    if (!product || !canAdd) return;
    addToCart(product.id);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  }

  function handleBuyNow() {
    if (!product || product.stock <= 0) return;
    if (inCart === 0 && canAdd) {
      addToCart(product.id);
    }
    navigate("/checkout");
  }

  async function share() {
    if (!product) return;
    const payload = { title: productText(product, "name"), url: location.href };
    if (navigator.share) {
      try {
        await navigator.share(payload);
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      setCopied(true);
    }
  }

  if (!product) {
    if (!lookupSettled) return null;
    return (
      <Screen tone="quiet" variant="list">
        <StickyPageHeader title={t("product.notFound")} onBack={goBack} backLabel={t("common.back")} tone="quiet" />
        <p className="note">{t("product.notFoundDesc")}</p>
      </Screen>
    );
  }

  const localizedProductName = productText(product, "name").toLowerCase();
  const isCandle = localizedProductName.includes("蜡烛") || localizedProductName.includes("candle") ||
    /小时|hours?/.test(product.burn ?? "");
  const isTextile = /(亚麻|棉|布|毯|围巾|手巾|手帕|袜|被|枕|窗帘|围裙|linen|cotton|cloth|towel|blanket|scarf|apron|curtain|pillow|fabric)/i.test(localizedProductName);

  const addLabel =
    product.stock <= 0
      ? t("common.soldOut")
      : justAdded
        ? t("product.copy.added")
        : t("product.addToCart");

  return (
    <Screen
      tone="scenic"
      variant="list"
      dock={
        copied ? null : (
          <div className="pdp-dock">
            <div className="glass pdp-bar">
              <button
                type="button"
                className="pdp-service-btn pressable"
                onClick={() => navigate("/support", { state: { product } })}
              >
                <Icon name="headset" size={19} />
                <span>{t("product.copy.help")}</span>
              </button>
              <div className="pdp-action-group">
                <button
                  type="button"
                  className="pdp-btn-cart pressable"
                  disabled={!canAdd}
                  onClick={handleAdd}
                >
                  {addLabel}
                </button>
                <button
                  type="button"
                  className="pdp-btn-buy pressable"
                  disabled={product.stock <= 0}
                  onClick={handleBuyNow}
                >
                  {t("product.copy.buyNow")}
                </button>
              </div>
            </div>
          </div>
        )
      }
    >
      <header
        className={`pdp-topbar${scrolled ? " scrolled" : ""}`}
        style={{ viewTransitionName: "product-hero-controls" }}
      >
        <button type="button" className="pdp-top-btn pressable" aria-label={t("common.back")} onClick={goBack}>
          <Icon name="back" size={18} />
        </button>

        <nav className={`pdp-top-tabs${scrolled ? " visible" : ""}`} aria-label="Product sections">
          {productSections.map((key) => {
            const label = key === "goods"
              ? t("product.copy.goods")
              : key === "reviews"
                ? t("product.copy.reviews")
                : t("product.copy.details");
            return (
            <button
              key={key}
              type="button"
              className={`pdp-top-tab${activeTab === key ? " active" : ""}`}
              onClick={() => scrollToSection(key)}
            >
              {label}
            </button>
            );
          })}
        </nav>

        <div className="pdp-top-actions">
          <button
            type="button"
            className="pdp-top-btn pressable"
            aria-label={t("product.copy.bag")}
            onClick={() => navigate("/cart")}
          >
            <Icon name="bag" size={17} />
            {cartTotalCount > 0 ? (
              <span className="pdp-top-badge">{cartTotalCount > 99 ? "99+" : cartTotalCount}</span>
            ) : null}
          </button>
          <button
            type="button"
            className={`pdp-top-btn pressable${favorites.includes(product.id) ? " active" : ""}`}
            aria-label={favorites.includes(product.id) ? t("product.copy.removeFavorite") : t("product.copy.save")}
            aria-pressed={favorites.includes(product.id)}
            onClick={() => toggleFavorite(product.id)}
          >
            <Icon name="heart" size={17} />
          </button>
          <button
            type="button"
            className="pdp-top-btn pressable"
            aria-label={t("product.share")}
            onClick={() => void share()}
          >
            <Icon name="share" size={17} />
          </button>
        </div>
      </header>

      <div className="stack pdp-stack">
        <div className="pdp-desktop-top">
        <ProductGallery images={gallery} alt={productText(product, "name")} onOpenLightbox={setLightboxIndex} />

        <div className="pdp-desktop-side">
        <div className="glass pdp-info-card">
          <div className="pdp-meta-top">
            <button
              type="button"
              className="pdp-series-link"
              onClick={() => navigate(`/shop/${product.category}`)}
            >
              {catLabel(product.category)} · {productText(product, "series")}
            </button>
            <span className="pdp-stock-text">
              {product.stock > 0
                ? `${t("product.stock")} ${product.stock} ${unit(product.unit)}`
                : t("common.soldOut")}
            </span>
          </div>

          <div className="pdp-title-row">
            <h1 className="pdp-title">{productText(product, "name")}</h1>
            <span className="pdp-price">{formatPrice(product.price)}</span>
          </div>

          <p className="pdp-summary">
            {productText(product, "summary")}
            {productText(product, "note") ? ` · ${productText(product, "note")}` : ""}
          </p>

          <div className="pdp-service-row">
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {t("product.copy.studioDirect")}
            </span>
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {t("product.copy.nextDayShip")}
            </span>
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {t("product.copy.afterSalesSupport")}
            </span>
          </div>
          <button
            type="button"
            className="text-btn pdp-policy-link"
            onClick={() => navigate("/service-policy")}
          >
            {t("product.copy.shippingReturnsPolicy")}
            <Icon name="chevron" size={13} className="chevron" />
          </button>
        </div>

        <div className="glass panel-list">
          <Row icon="shelf" title={t("product.spec")} value={product.spec} />
          {product.scent ? <Row icon="incense" title={t("product.scent")} value={product.scent} /> : null}
          {product.burn ? <Row icon="flame" title={t("product.burn")} value={product.burn} /> : null}
          <Row icon="mapPin" title={t("product.origin")} value={product.origin} />
        </div>

        {pair ? (
          <div className="glass panel-list">
            <Row
              image={pair.image}
              title={`${t("product.pairsWith")} · ${productText(pair, "name")}`}
              sub={productText(pair, "summary")}
              value={formatPrice(pair.price)}
              chevron
              onClick={() => openProduct(pair.id)}
            />
          </div>
        ) : null}

        <div className="pdp-desktop-actions">
          <button
            type="button"
            className="pdp-service-btn glass pressable"
            style={{ height: 46, borderRadius: "var(--radius-capsule)", flexDirection: "row", gap: 6 }}
            onClick={() => navigate("/support", { state: { product } })}
          >
            <Icon name="headset" size={18} />
            <span>{t("product.copy.help")}</span>
          </button>
          <button
            type="button"
            className="pdp-btn-cart pressable"
            style={{ flex: 1, height: 46 }}
            disabled={!canAdd}
            onClick={handleAdd}
          >
            {addLabel}
          </button>
          <button
            type="button"
            className="pdp-btn-buy pressable"
            style={{ flex: 1, height: 46 }}
            disabled={product.stock <= 0}
            onClick={handleBuyNow}
          >
            {t("product.copy.buyNow")}
          </button>
        </div>
        </div>
        </div>

        <div ref={reviewsRef}>
          <SectionLabel>{t("product.copy.reviews")}</SectionLabel>
          <div className="glass review-card">
            <div className="review-head">
              <div className="review-score">
                <Icon name="star" size={16} className="star-icon" />
                <span>{avgRating}</span>
                <small>{count(reviews.length, "review")}</small>
              </div>
              <button
                type="button"
                className="review-write-btn pressable"
                disabled={reviewButton.disabled}
                onClick={reviewButton.onClick}
              >
                {reviewButton.label}
              </button>
            </div>
            {reviews.map((rev) => (
              <div key={rev.id} className="review-item">
                <div className="review-item-top">
                  <span className="review-author">{rev.author}</span>
                  <span className="review-date">{rev.createdAt}</span>
                </div>
                <div className="review-stars" aria-label={`${rev.rating} stars`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Icon key={n} name="star" size={12} className={n <= rev.rating ? "filled" : undefined} />
                  ))}
                </div>
                <p className="review-content">{rev.content}</p>
              </div>
            ))}
          </div>
        </div>

        <div ref={detailRef}>
          <SectionLabel>{t("product.copy.productDetails")}</SectionLabel>
          <div className="glass pdp-detail-card">
            <div className="pdp-detail-block">
              <h3>{t("product.copy.aboutThisPiece")}</h3>
              <p>
                {t("product.copy.nameIsPartOfThe", { name: productText(product, "name"), series: productText(product, "series"), origin: product.origin, summary: productText(product, "summary"), note: productText(product, "note") })}
              </p>
            </div>
            <div className="pdp-detail-block">
              <h3>{t("product.copy.careUsage")}</h3>
              <p>
                {product.category === "tea"
                  ? t("product.copy.followTheBrewingGuidanceOn")
                  : product.category === "scent" && isCandle
                    ? t("product.copy.trimTheWickToAbout")
                    : product.category === "scent"
                  ? t("product.copy.lightTheTipUntilIt")
                  : product.category === "tableware"
                      ? t("product.copy.handWashWithMildSoap")
                      : product.category === "textile" && isTextile
                        ? t("product.copy.gentleMachineWashColdOr")
                        : t("product.copy.careForTheItemAccording")}
              </p>
            </div>
            {gallery[1] ? (
              <SmartImage
                className="pdp-detail-img"
                src={gallery[1]}
                alt={`${productText(product, "name")} detail`}
                width={800}
                height={600}
                style={{ cursor: "zoom-in" }}
                onClick={() => setLightboxIndex(1)}
              />
            ) : null}
          </div>
        </div>
      </div>

      {reviewOpen ? (
        <Sheet title={t("product.copy.writeAReview")} onClose={() => setReviewOpen(false)}>
          <form
            className="review-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitReview();
            }}
          >
            <div className="review-star-picker">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`review-star-btn pressable${n <= reviewRating ? " active" : ""}`}
                  aria-label={`${n} stars`}
                  onClick={() => setReviewRating(n)}
                >
                  <Icon name="star" size={24} />
                </button>
              ))}
            </div>
            <textarea
              className="review-textarea"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder={t("product.copy.shareYourThoughtsOnThis")}
            />
            {reviewError ? <p className="form-error">{reviewError}</p> : null}
            <button
              type="submit"
              className="primary pressable"
              disabled={reviewPending || !reviewText.trim()}
              aria-busy={reviewPending}
            >
              {reviewPending ? <LoadingMark /> : null}
              {reviewPending
                ? t("product.copy.submitting")
                : t("product.copy.submitReview")}
            </button>
          </form>
        </Sheet>
      ) : null}

      {copied ? (
        <Sheet title={t("product.share")} onClose={() => setCopied(false)}>
          <div className="sheet-hero">
            <p className="statement">{t("product.copied")}</p>
          </div>
        </Sheet>
      ) : null}

      <ProductLightbox
        images={gallery}
        alt={productText(product, "name")}
        index={lightboxIndex}
        onChange={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
      <BackToTop />
    </Screen>
  );
}
