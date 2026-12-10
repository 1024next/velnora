import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { IconButton, Row, Screen, SectionLabel, Sheet } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useShopStore } from "../stores/useShopStore";

interface ProductReview {
  id: number;
  productId: string;
  author: string;
  rating: number;
  content: string;
  createdAt: string;
}

export function ProductPage() {
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const { locale, t, catLabel, productText } = useI18n();
  const products = useShopStore((state) => state.catalog.products);
  const cart = useShopStore((state) => state.cart);
  const token = useShopStore((state) => state.token);
  const addToCart = useShopStore((state) => state.addToCart);

  const product = products.find((item) => item.id === id);
  const pair = products.find((item) => item.id === product?.pairsWith);
  const [copied, setCopied] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [activeTab, setActiveTab] = useState<"goods" | "reviews" | "detail">("goods");
  const galleryRef = useRef<HTMLDivElement>(null);
  const reviewsRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const [reviews, setReviews] = useState<ProductReview[]>([]);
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
    fetch(`/api/products/${encodeURIComponent(id)}/reviews`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: ProductReview[]) => {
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
    fetch(`/api/products/${encodeURIComponent(id)}/review-eligibility`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : { reason: "login" }))
      .then((data: { reason?: string }) => {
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
      const res = await fetch(`/api/products/${encodeURIComponent(product.id)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          rating: reviewRating,
          content: reviewText.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ProductReview & { error?: string };
      if (!res.ok) {
        setReviewError(data.error || (locale === "en" ? "Could not submit review" : "评价没有提交成功"));
        return;
      }
      setReviews((prev) => [data, ...prev]);
      setReviewText("");
      setReviewRating(5);
      setReviewOpen(false);
    } catch {
      setReviewError(locale === "en" ? "Network error, please retry" : "网络不通，请稍后再试");
    } finally {
      setReviewPending(false);
    }
  }

  const reviewButton = (() => {
    if (eligibility === "ok") {
      return { label: locale === "en" ? "Write a Review" : "写评价", disabled: false, onClick: () => setReviewOpen(true) };
    }
    if (eligibility === "login") {
      return {
        label: locale === "en" ? "Log in to Review" : "登录后评价",
        disabled: false,
        onClick: () => navigate("/login", { state: { from: `/product/${id}` } }),
      };
    }
    if (eligibility === "not_received") {
      return {
        label: locale === "en" ? "Review after receipt" : "确认收货后可评价",
        disabled: true,
        onClick: () => {},
      };
    }
    return {
      label: eligibility === null ? (locale === "en" ? "Write a Review" : "写评价") : locale === "en" ? "Buy to Review" : "购买后可评价",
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

  const inCart = cart.find((line) => line.productId === id)?.qty ?? 0;
  const cartTotalCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const canAdd = Boolean(product && product.stock > inCart);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 120);
      const detailTop = detailRef.current?.getBoundingClientRect().top ?? Infinity;
      const reviewsTop = reviewsRef.current?.getBoundingClientRect().top ?? Infinity;
      if (detailTop <= 110) setActiveTab("detail");
      else if (reviewsTop <= 110) setActiveTab("reviews");
      else setActiveTab("goods");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      else if (e.key === "ArrowLeft") setLightboxIndex((i) => (i !== null ? Math.max(0, i - 1) : null));
      else if (e.key === "ArrowRight") setLightboxIndex((i) => (i !== null ? Math.min(gallery.length - 1, i + 1) : null));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, gallery.length]);

  function scrollToSection(tab: "goods" | "reviews" | "detail") {
    setActiveTab(tab);
    if (tab === "goods") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = tab === "reviews" ? reviewsRef.current : detailRef.current;
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 64;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/shop");
  };

  function jumpToSlide(idx: number) {
    const clamped = Math.max(0, Math.min(idx, gallery.length - 1));
    setSlideIndex(clamped);
    const el = galleryRef.current;
    if (el) {
      el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
    }
  }

  function onGalleryScroll() {
    const el = galleryRef.current;
    if (!el || el.clientWidth <= 0) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    if (next !== slideIndex) setSlideIndex(next);
  }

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
    return (
      <Screen tone="quiet" variant="list">
        <header className="toolbar">
          <IconButton name="back" label={t("common.back")} onClick={goBack} />
        </header>
        <h1 className="large-title">{t("product.notFound")}</h1>
        <p className="note">{t("product.notFoundDesc")}</p>
      </Screen>
    );
  }

  const addLabel =
    product.stock <= 0
      ? t("common.soldOut")
      : justAdded
        ? locale === "en"
          ? "Added"
          : "已加入"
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
                <span>{locale === "en" ? "Help" : "客服"}</span>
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
                  {locale === "en" ? "Buy Now" : "立即购买"}
                </button>
              </div>
            </div>
          </div>
        )
      }
    >
      <header className={`pdp-topbar${scrolled ? " scrolled" : ""}`}>
        <button type="button" className="pdp-top-btn pressable" aria-label={t("common.back")} onClick={goBack}>
          <Icon name="back" size={18} />
        </button>

        <nav className={`pdp-top-tabs${scrolled ? " visible" : ""}`} aria-label="Product sections">
          {(
            [
              ["goods", locale === "en" ? "Goods" : "商品"],
              ["reviews", locale === "en" ? "Reviews" : "评价"],
              ["detail", locale === "en" ? "Details" : "详情"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`pdp-top-tab${activeTab === key ? " active" : ""}`}
              onClick={() => scrollToSection(key)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="pdp-top-actions">
          <button
            type="button"
            className="pdp-top-btn pressable"
            aria-label={locale === "en" ? "Bag" : "口袋"}
            onClick={() => navigate("/cart")}
          >
            <Icon name="bag" size={17} />
            {cartTotalCount > 0 ? (
              <span className="pdp-top-badge">{cartTotalCount > 99 ? "99+" : cartTotalCount}</span>
            ) : null}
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
        <div className="pdp-carousel-wrap">
          <div ref={galleryRef} className="pdp-gallery" onScroll={onGalleryScroll}>
            {gallery.map((src, idx) => (
              <div key={src} className="pdp-slide">
                <img
                  src={src}
                  alt={`${productText(product, "name")} ${idx + 1}`}
                  style={{ cursor: "zoom-in" }}
                  onClick={() => setLightboxIndex(idx)}
                />
              </div>
            ))}
          </div>

          {slideIndex > 0 ? (
            <button
              type="button"
              className="pdp-nav-arrow left pressable"
              aria-label="Previous image"
              onClick={(e) => {
                e.stopPropagation();
                jumpToSlide(slideIndex - 1);
              }}
            >
              <Icon name="back" size={18} />
            </button>
          ) : null}
          {slideIndex < gallery.length - 1 ? (
            <button
              type="button"
              className="pdp-nav-arrow right pressable"
              aria-label="Next image"
              onClick={(e) => {
                e.stopPropagation();
                jumpToSlide(slideIndex + 1);
              }}
            >
              <Icon name="chevron" size={18} />
            </button>
          ) : null}

          {gallery.length > 1 ? (
            <div className="pdp-dots" role="tablist" aria-label="Product images">
              {gallery.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  aria-label={`Image ${idx + 1}`}
                  className={`pdp-dot${idx === slideIndex ? " active" : ""}`}
                  onClick={() => jumpToSlide(idx)}
                />
              ))}
            </div>
          ) : null}

          <span className="pdp-counter">
            {slideIndex + 1} / {gallery.length}
          </span>
        </div>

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
                ? `${t("product.stock")} ${product.stock} ${product.unit}`
                : t("common.soldOut")}
            </span>
          </div>

          <div className="pdp-title-row">
            <h1 className="pdp-title">{productText(product, "name")}</h1>
            <span className="pdp-price">
              <small>¥</small>
              {product.price}
            </span>
          </div>

          <p className="pdp-summary">
            {productText(product, "summary")}
            {productText(product, "note") ? ` · ${productText(product, "note")}` : ""}
          </p>

          <div className="pdp-service-row">
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {locale === "en" ? "Studio Direct" : "工作室直发"}
            </span>
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {locale === "en" ? "Next-day Ship" : "次日发出"}
            </span>
            <span className="pdp-service-item">
              <Icon name="check" size={13} />
              {locale === "en" ? "Safe Packaging" : "破损包赔"}
            </span>
          </div>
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
              value={`¥${pair.price}`}
              chevron
              onClick={() => navigate(`/product/${pair.id}`)}
            />
          </div>
        ) : null}

        <div className="pdp-desktop-actions">
          <button
            type="button"
            className="pdp-service-btn glass pressable"
            style={{ padding: "0 16px", height: 46, borderRadius: "var(--radius-capsule)", flexDirection: "row", gap: 6 }}
            onClick={() => navigate("/support", { state: { product } })}
          >
            <Icon name="headset" size={18} />
            <span>{locale === "en" ? "Help" : "客服"}</span>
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
            {locale === "en" ? "Buy Now" : "立即购买"}
          </button>
        </div>
        </div>
        </div>

        <div ref={reviewsRef}>
          <SectionLabel>{locale === "en" ? "Reviews" : "商品评价"}</SectionLabel>
          <div className="glass review-card">
            <div className="review-head">
              <div className="review-score">
                <Icon name="star" size={16} className="star-icon" />
                <span>{avgRating}</span>
                <small>{locale === "en" ? `${reviews.length} reviews` : `共 ${reviews.length} 条评价`}</small>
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
          <SectionLabel>{locale === "en" ? "Product Details" : "商品详情"}</SectionLabel>
          <div className="glass pdp-detail-card">
            <div className="pdp-detail-block">
              <h3>{locale === "en" ? "About this piece" : "设计说明"}</h3>
              <p>
                {locale === "en"
                  ? `${productText(product, "name")} is part of the ${productText(product, "series")} crafted in ${product.origin}. ${productText(product, "summary")}. ${productText(product, "note")}.`
                  : `${product.name}属于${product.series}，产自${product.origin}。${product.summary}，${product.note}。适合日常居家、书房或客厅空间使用。`}
              </p>
            </div>
            <div className="pdp-detail-block">
              <h3>{locale === "en" ? "Care & Usage" : "使用与养护"}</h3>
              <p>
                {product.category === "incense"
                  ? locale === "en"
                    ? "Light the tip until it glows, gently fan out the flame, and place on a heat-resistant holder in a ventilated space."
                    : "点燃顶端待明火熄灭后置于耐热香插上，建议在通风处使用，避免风口直吹。"
                  : product.category === "candle"
                    ? locale === "en"
                      ? "Trim the wick to 5mm before each burn and allow the wax pool to reach the edge on the first lighting."
                      : "每次点燃前建议修剪烛芯至 5mm，首次燃烧至表面蜡液融平可减少挂壁。"
                    : product.category === "vessel"
                      ? locale === "en"
                        ? "Hand wash with mild soap and warm water. Dry naturally with a soft cloth."
                        : "建议用温水与中性洗剂轻柔手洗，避免钢丝球擦拭，洗后自然晾干。"
                      : locale === "en"
                        ? "Gentle machine wash cold or hand wash. Hang dry in shade to preserve natural fibers."
                        : "建议冷水轻柔手洗或套袋机洗，阴凉处自然悬挂晾干以保持织物手感。"}
              </p>
            </div>
            {gallery[1] ? (
              <img
                className="pdp-detail-img"
                src={gallery[1]}
                alt={`${productText(product, "name")} detail`}
                loading="lazy"
                style={{ cursor: "zoom-in" }}
                onClick={() => setLightboxIndex(1)}
              />
            ) : null}
          </div>
        </div>
      </div>

      {reviewOpen ? (
        <Sheet title={locale === "en" ? "Write a Review" : "发表评价"} onClose={() => setReviewOpen(false)}>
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
              placeholder={locale === "en" ? "Share your thoughts on this product..." : "写下你的使用体验与感受..."}
            />
            {reviewError ? <p className="form-error">{reviewError}</p> : null}
            <button
              type="submit"
              className="primary pressable"
              disabled={reviewPending || !reviewText.trim()}
            >
              {reviewPending
                ? locale === "en"
                  ? "Submitting..."
                  : "正在提交..."
                : locale === "en"
                  ? "Submit Review"
                  : "提交评价"}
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

      {lightboxIndex !== null
        ? createPortal(
            <div
              className="pdp-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label={productText(product, "name")}
              onClick={() => setLightboxIndex(null)}
            >
              <div className="pdp-lightbox-top" onClick={(e) => e.stopPropagation()}>
                <span className="pdp-lightbox-count">
                  {lightboxIndex + 1} / {gallery.length}
                </span>
                <button
                  type="button"
                  className="pdp-lightbox-close pressable"
                  aria-label={t("common.close")}
                  onClick={() => setLightboxIndex(null)}
                >
                  <Icon name="x" size={20} />
                </button>
              </div>
              <div className="pdp-lightbox-stage">
                {lightboxIndex > 0 ? (
                  <button
                    type="button"
                    className="pdp-lightbox-nav left pressable"
                    aria-label="Previous image"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxIndex((i) => (i !== null ? Math.max(0, i - 1) : 0));
                    }}
                  >
                    <Icon name="back" size={18} />
                  </button>
                ) : null}
                <img
                  className="pdp-lightbox-img"
                  src={gallery[lightboxIndex]}
                  alt={`${productText(product, "name")} ${lightboxIndex + 1}`}
                  onClick={(e) => e.stopPropagation()}
                />
                {lightboxIndex < gallery.length - 1 ? (
                  <button
                    type="button"
                    className="pdp-lightbox-nav right pressable"
                    aria-label="Next image"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxIndex((i) => (i !== null ? Math.min(gallery.length - 1, i + 1) : 0));
                    }}
                  >
                    <Icon name="chevron" size={18} />
                  </button>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </Screen>
  );
}
