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
  const { locale, t, L, formatPrice, count, unit, catLabel, productText } = useI18n();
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
      setReviewError(error instanceof Error ? error.message : L("网络不通，请稍后再试", "Network error, please retry", "Lỗi mạng, vui lòng thử lại"));
    } finally {
      setReviewPending(false);
    }
  }

  const reviewButton = (() => {
    if (eligibility === "ok") {
      return { label: L("写评价", "Write a Review", "Viết đánh giá"), disabled: false, onClick: () => setReviewOpen(true) };
    }
    if (eligibility === "login") {
      return {
        label: L("登录后评价", "Log in to Review", "Đăng nhập để đánh giá"),
        disabled: false,
        onClick: () => navigate("/login", { state: { from: `/product/${id}` } }),
      };
    }
    if (eligibility === "not_received") {
      return {
        label: L("确认收货后可评价", "Review after receipt", "Nhận hàng để đánh giá"),
        disabled: true,
        onClick: () => {},
      };
    }
    return {
      label: eligibility === null ? L("写评价", "Write a Review", "Viết đánh giá") : L("购买后可评价", "Buy to Review", "Mua để đánh giá"),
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
        ? L("已加入", "Added", "Đã thêm")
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
                <span>{L("客服", "Help", "Hỗ trợ")}</span>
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
                  {L("立即购买", "Buy Now", "Mua ngay")}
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
              ? L("商品", "Goods", "Sản phẩm")
              : key === "reviews"
                ? L("评价", "Reviews", "Đánh giá")
                : L("详情", "Details", "Chi tiết");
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
            aria-label={L("口袋", "Bag", "Giỏ")}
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
            aria-label={favorites.includes(product.id) ? L("取消收藏", "Remove favorite", "Bỏ lưu") : L("收藏", "Save", "Lưu")}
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
              {L("工作室直发", "Studio Direct", "Gửi từ xưởng")}
            </span>
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {L("次日发出", "Next-day Ship", "Giao hôm sau")}
            </span>
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {L("售后有客服", "After-sales support", "Có hỗ trợ hậu mãi")}
            </span>
          </div>
          <button
            type="button"
            className="text-btn pdp-policy-link"
            onClick={() => navigate("/service-policy")}
          >
            {L("查看配送与售后政策", "Shipping & returns policy", "Chính sách vận chuyển & đổi trả")}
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
            <span>{L("客服", "Help", "Hỗ trợ")}</span>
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
            {L("立即购买", "Buy Now", "Mua ngay")}
          </button>
        </div>
        </div>
        </div>

        <div ref={reviewsRef}>
          <SectionLabel>{L("商品评价", "Reviews", "Đánh giá sản phẩm")}</SectionLabel>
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
          <SectionLabel>{L("商品详情", "Product Details", "Chi tiết sản phẩm")}</SectionLabel>
          <div className="glass pdp-detail-card">
            <div className="pdp-detail-block">
              <h3>{L("设计说明", "About this piece", "Giới thiệu sản phẩm")}</h3>
              <p>
                {L(
                  `${product.name}属于${product.series}，产自${product.origin}。${product.summary}，${product.note}。适合日常居家、书房或客厅空间使用。`,
                  `${productText(product, "name")} is part of the ${productText(product, "series")} crafted in ${product.origin}. ${productText(product, "summary")}. ${productText(product, "note")}.`,
                  `${productText(product, "name")} thuộc bộ sưu tập ${productText(product, "series")}, chế tác tại ${product.origin}. ${productText(product, "summary")}. ${productText(product, "note")}.`,
                )}
              </p>
            </div>
            <div className="pdp-detail-block">
              <h3>{L("使用与养护", "Care & Usage", "Hướng dẫn sử dụng & bảo quản")}</h3>
              <p>
                {product.category === "tea"
                  ? L(
                      "请按商品包装建议冲泡，并密封避光、防潮保存。",
                      "Follow the brewing guidance on the package. Store sealed, away from light and moisture.",
                      "Pha theo hướng dẫn trên bao bì. Bảo quản kín, tránh ánh sáng và độ ẩm.",
                    )
                  : product.category === "scent" && isCandle
                    ? L(
                        "每次点燃前将烛芯修剪至约 5 mm；首次点燃可让表层蜡液均匀融化。",
                        "Trim the wick to about 5 mm before each burn. On the first use, let the wax melt evenly across the surface.",
                        "Cắt bấc còn khoảng 5 mm trước mỗi lần đốt. Ở lần đầu, để sáp tan đều trên bề mặt.",
                      )
                    : product.category === "scent"
                  ? L(
                      "点燃顶端待明火熄灭后置于耐热香插上，建议在通风处使用，避免风口直吹。",
                      "Light the tip until it glows, gently fan out the flame, and place on a heat-resistant holder in a ventilated space.",
                      "Đốt đầu nhang cho đến khi cháy đỏ, quạt nhẹ tắt lửa rồi đặt lên đế chịu nhiệt ở nơi thoáng gió.",
                    )
                  : product.category === "tableware"
                      ? L(
                          "建议用温水与中性洗剂轻柔手洗，避免钢丝球擦拭，洗后自然晾干。",
                          "Hand wash with mild soap and warm water. Dry naturally with a soft cloth.",
                          "Rửa nhẹ bằng nước ấm và xà phòng dịu nhẹ, tránh dùng cọ kim loại và để khô tự nhiên.",
                        )
                      : product.category === "textile" && isTextile
                        ? L(
                          "建议冷水轻柔手洗或套袋机洗，阴凉处自然悬挂晾干以保持织物手感。",
                          "Gentle machine wash cold or hand wash. Hang dry in shade to preserve natural fibers.",
                          "Giặt tay nhẹ với nước lạnh hoặc giặt máy chế độ nhẹ, phơi trong bóng râm để giữ độ mềm của vải.",
                          )
                        : L(
                            "请按商品材质与随附说明进行养护，避免使用可能损伤表面的清洁方式。",
                            "Care for the item according to its material and included instructions. Avoid cleaning methods that may damage the surface.",
                            "Bảo quản theo chất liệu và hướng dẫn đi kèm. Tránh cách vệ sinh có thể làm hỏng bề mặt.",
                          )}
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
        <Sheet title={L("发表评价", "Write a Review", "Viết đánh giá")} onClose={() => setReviewOpen(false)}>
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
              placeholder={L("写下你的使用体验与感受...", "Share your thoughts on this product...", "Chia sẻ trải nghiệm của bạn về sản phẩm...")}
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
                ? L("正在提交...", "Submitting...", "Đang gửi...")
                : L("提交评价", "Submit Review", "Gửi đánh giá")}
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
