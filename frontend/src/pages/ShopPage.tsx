import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useNavigationType, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SmartImage } from "../components/SmartImage";
import { ProductLoadingSkeleton } from "../components/product/ProductLoadingSkeleton";
import { BackToTop, LoadingMark, Screen, Sheet, TabBar } from "../components/ui";
import { catalogApi } from "../api";
import { rememberProducts } from "../lib/productCache";
import { soldCount } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { useProductNavigation } from "../lib/productNavigation";
import { resolveSiteOrigin, usePageSeo } from "../lib/seo";
import { categoryIds } from "../lib/categories";
import {
  isShopCategory,
  selectedShopSorts,
  shopSortOptions,
  shopViewCache,
  toggleShopSort,
  type ShopSortKey,
  type ShopFilters,
  type ShopViewMode,
} from "../lib/shopView";
import { useShopStore } from "../stores/useShopStore";
import type { Category, Product } from "../types/shop";

export function ShopPage() {
  const navigate = useNavigate();
  const openProduct = useProductNavigation();
  const navigationType = useNavigationType();
  const { category } = useParams();
  const { locale, t, formatPrice, catLabel, productText } = useI18n();
  const shop = useShopStore((state) => state.catalog.shop);
  const products = useShopStore((state) => state.catalog.products);
  const cachedView = shopViewCache.get(category || "all");
  const restoreCachedView = navigationType === "POP" && Boolean(cachedView?.shown.length);
  const [query, setQuery] = useState(() => restoreCachedView ? cachedView?.query ?? "" : "");
  const [sort, setSort] = useState<string>(() => restoreCachedView ? cachedView?.sort ?? "default" : "default");
  const defaultFilters: ShopFilters = { priceMin: "", priceMax: "", inStock: false, minRating: 0 };
  const [filters, setFilters] = useState<ShopFilters>(() => restoreCachedView ? cachedView?.filters ?? defaultFilters : defaultFilters);
  const [draftFilters, setDraftFilters] = useState<ShopFilters>(filters);
  const [filterError, setFilterError] = useState("");
  const [listingError, setListingError] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [view, setView] = useState<ShopViewMode>(() => restoreCachedView ? cachedView?.view ?? "grid" : "grid");
  const [shown, setShown] = useState<Product[]>(() => {
    if (restoreCachedView) return cachedView?.shown ?? [];
    if (isShopCategory(category)) return [];
    return products;
  });
  const [total, setTotal] = useState(() => restoreCachedView ? cachedView?.total ?? 0 : products.length);
  const [categoryLoading, setCategoryLoading] = useState(() => !restoreCachedView);
  const [page, setPage] = useState(() => restoreCachedView ? cachedView?.page ?? 1 : 1);
  const [hasMore, setHasMore] = useState(() => restoreCachedView ? cachedView?.hasMore ?? false : false);
  const [loadingPage, setLoadingPage] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [draftSort, setDraftSort] = useState(sort);
  const selectedSorts = selectedShopSorts(sort);
  const draftSorts = selectedShopSorts(draftSort);
  function toggleSort(key: ShopSortKey) { setDraftSort(toggleShopSort(draftSort, key)); }
  const inputRef = useRef<HTMLInputElement>(null);
  const [headerStuck, setHeaderStuck] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const loadingMoreRef = useRef(false);
  const needle = query.trim();

  const activeCategory: "all" | Category =
    isShopCategory(category) ? category : "all";
  const criteriaKey = `${activeCategory}|${needle}|${sort}|${JSON.stringify(filters)}`;
  const previousListingCriteria = useRef(criteriaKey);
  const currentListingRequest = useRef(criteriaKey);

  const shopSeo = useMemo(() => {
    const shopName = shop.name || "Velnora";
    const origin = resolveSiteOrigin(shop.siteUrl);
    const isCat = activeCategory !== "all";
    const catName = isCat ? catLabel(activeCategory) : t("shop.title");
    const path = isCat ? `/shop/${activeCategory}` : "/shop";
    const title = `${catName} — ${shopName}`;
    const description = isCat
      ? t("shop.copy.exploreHandcraftedCategoryCuratedBy", { shopName: shopName, category: catName })
      : shop.seoDescription ||
        t("shop.copy.browseFragranceTeaObjectsTextiles", { shopName: shopName });

    const breadcrumbs = [
      { "@type": "ListItem", position: 1, name: t("tab.home"), item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: t("tab.shop"), item: `${origin}/shop` },
    ];
    if (isCat) {
      breadcrumbs.push({ "@type": "ListItem", position: 3, name: catName, item: `${origin}${path}` });
    }

    return {
      title,
      description,
      keywords: [catName, shopName, shop.seoKeywords].filter(Boolean).join(", "),
      canonicalPath: path,
      siteUrl: shop.siteUrl,
      ogType: "website" as const,
      locale,
      jsonLd: [
        {
          "@type": "CollectionPage",
          name: catName,
          description,
          url: `${origin}${path}`,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbs,
        },
      ],
    };
  }, [t, activeCategory, catLabel, locale, shop.name, shop.seoDescription, shop.seoKeywords, shop.siteUrl, t]);

  usePageSeo(shopSeo);

  const scrollResultsToTop = useCallback(() => {
    const target = resultsTopRef.current;
    if (!target) return;
    const headerBottom = document.querySelector(".shop-sticky-header")?.getBoundingClientRect().bottom ?? 0;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerBottom);
    window.scrollTo({ top, behavior: "auto" });
  }, []);

  useEffect(() => {
    if (shown.length || loadingPage || products.length === 0 || listingError || needle || sort !== "default" || filters.priceMin || filters.priceMax || filters.inStock || filters.minRating) return;
    setShown(products.filter((p) => activeCategory === "all" || p.category === activeCategory));
    setTotal(products.filter((p) => activeCategory === "all" || p.category === activeCategory).length);
  }, [activeCategory, filters, listingError, loadingPage, needle, products, shown.length, sort]);

  useEffect(() => {
    rememberProducts(shown);
    shopViewCache.set(category || "all", { shown, total, page, hasMore, query, sort, view, filters });
  }, [category, filters, hasMore, page, query, shown, sort, total, view]);

  const settledCategory = useRef(restoreCachedView || activeCategory === "all" ? activeCategory : "");
  if (settledCategory.current !== activeCategory) {
    const cached = navigationType === "POP" ? shopViewCache.get(category || "all") : undefined;
    if (cached?.shown.length) {
      settledCategory.current = activeCategory;
      setShown(cached.shown);
      setTotal(cached.total);
      setPage(cached.page);
      setHasMore(cached.hasMore);
      setQuery(cached.query);
      setSort(cached.sort);
      setView(cached.view);
      setFilters(cached.filters ?? defaultFilters);
      setCategoryLoading(false);
    } else if (!categoryLoading) {
      setCategoryLoading(true);
    }
  }

  useEffect(() => {
    const criteria = criteriaKey;
    currentListingRequest.current = criteria;
    const criteriaChanged = previousListingCriteria.current !== criteria;
    previousListingCriteria.current = criteria;
    if (restoreCachedView && sort === cachedView?.sort && query === cachedView?.query && JSON.stringify(filters) === JSON.stringify(cachedView?.filters ?? defaultFilters)) {
      if (criteriaChanged) window.requestAnimationFrame(scrollResultsToTop);
      return;
    }
    let active = true;
    const switchingCategory = settledCategory.current !== activeCategory;
    if (switchingCategory) setCategoryLoading(true);
    const timer = window.setTimeout(async () => {
      setLoadingPage(true);
      try {
        setListingError(false);
        const data = await catalogApi.products({
          page: 1,
          pageSize: 24,
          sort,
          priceMin: filters.priceMin ? Number(filters.priceMin) : undefined,
          priceMax: filters.priceMax ? Number(filters.priceMax) : undefined,
          inStock: filters.inStock,
          minRating: filters.minRating || undefined,
          category: activeCategory === "all" ? undefined : activeCategory,
          q: needle || undefined,
        }, locale);
        if (!active) return;
        setShown(Array.isArray(data.items) ? data.items : []);
        setTotal(data.total ?? 0);
        setPage(data.page ?? 1);
        setHasMore(Boolean(data.hasMore));
      } catch {
        if (!active) return;
        setShown([]);
        setTotal(0);
        setHasMore(false);
        setListingError(true);
      } finally {
        if (active) {
          setLoadingPage(false);
          setCategoryLoading(false);
          settledCategory.current = activeCategory;
          if (criteriaChanged) {
            window.requestAnimationFrame(() => {
              if (active) scrollResultsToTop();
            });
          }
        }
      }
    }, needle ? 200 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeCategory, criteriaKey, filters, locale, needle, query, restoreCachedView, retryKey, scrollResultsToTop, sort]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadingPage || loadMoreError) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingPage(true);
        setLoadingMore(true);
        const requestCriteria = criteriaKey;
        const nextPage = page + 1;
        catalogApi.products({
          page: nextPage,
          pageSize: 24,
          sort,
          priceMin: filters.priceMin ? Number(filters.priceMin) : undefined,
          priceMax: filters.priceMax ? Number(filters.priceMax) : undefined,
          inStock: filters.inStock,
          minRating: filters.minRating || undefined,
          category: activeCategory === "all" ? undefined : activeCategory,
          q: needle || undefined,
        }, locale)
          .then((data) => {
            if (currentListingRequest.current !== requestCriteria) return;
            setLoadMoreError(false);
            if (!Array.isArray(data.items)) return;
            setShown((prev) => {
              const seen = new Set(prev.map((p) => p.id));
              return [...prev, ...data.items.filter((item) => !seen.has(item.id))];
            });
            setPage(data.page ?? nextPage);
            setHasMore(Boolean(data.hasMore));
          })
          .catch(() => {
            if (currentListingRequest.current === requestCriteria) setLoadMoreError(true);
          })
          .finally(() => {
            loadingMoreRef.current = false;
            if (currentListingRequest.current === requestCriteria) {
              setLoadingPage(false);
              setLoadingMore(false);
            }
          });
      },
      { rootMargin: "240px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeCategory, criteriaKey, filters, hasMore, loadMoreError, loadingPage, locale, needle, page, sort]);

  function applyFilters() {
    const min = draftFilters.priceMin ? Number(draftFilters.priceMin) : 0;
    const max = draftFilters.priceMax ? Number(draftFilters.priceMax) : 0;
    if ((min && (!Number.isFinite(min) || min < 0)) || (max && (!Number.isFinite(max) || max < 0)) || (min && max && min > max)) {
      setFilterError(t("shop.copy.checkThePriceRange"));
      return;
    }
    setFilterError("");
    setFilters({ ...draftFilters, priceMin: min ? String(Math.round(min)) : "", priceMax: max ? String(Math.round(max)) : "" });
    setSortOpen(false);
  }

  async function retryMore() {
    if (loadingMoreRef.current) return;
    const requestCriteria = criteriaKey;
    const nextPage = page + 1;
    loadingMoreRef.current = true; setLoadingMore(true); setLoadMoreError(false);
    try {
      const data = await catalogApi.products({ page: nextPage, pageSize: 24, sort, category: activeCategory === "all" ? undefined : activeCategory, q: needle || undefined, priceMin: filters.priceMin ? Number(filters.priceMin) : undefined, priceMax: filters.priceMax ? Number(filters.priceMax) : undefined, inStock: filters.inStock, minRating: filters.minRating || undefined }, locale);
      if (currentListingRequest.current !== requestCriteria) return;
      setShown((prev) => { const seen = new Set(prev.map((p) => p.id)); return [...prev, ...data.items.filter((item) => !seen.has(item.id))]; });
      setPage(data.page ?? nextPage); setHasMore(Boolean(data.hasMore));
    } catch { if (currentListingRequest.current === requestCriteria) setLoadMoreError(true); }
    finally { loadingMoreRef.current = false; if (currentListingRequest.current === requestCriteria) setLoadingMore(false); }
  }

  useEffect(() => {
    if (sessionStorage.getItem("velnora-focus-search") !== "1") return;
    sessionStorage.removeItem("velnora-focus-search");
    inputRef.current?.focus();
  }, [category]);

  useEffect(() => {
    const onScroll = () => setHeaderStuck(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const focusSearch = () => inputRef.current?.focus();
    window.addEventListener("velnora-focus-shop-search", focusSearch);
    return () => window.removeEventListener("velnora-focus-shop-search", focusSearch);
  }, []);

  return (
    <Screen tone="quiet" variant="list" dock={<TabBar current="shop" />}>
      <header className={headerStuck ? "shop-sticky-header is-stuck" : "shop-sticky-header"}>
        <div className="segment shop-cat-bar" role="tablist" aria-label={t("shop.copy.categories")}>
          <button
            type="button"
            className={activeCategory === "all" ? "shop-cat-pin active" : "shop-cat-pin"}
            onClick={() => navigate("/shop")}
          >
            {t("common.all")}
          </button>
          <div className="shop-cat-scroll">
            {categoryIds.map((group) => (
              <button
                key={group}
                type="button"
                className={activeCategory === group ? "active" : undefined}
                aria-label={catLabel(group)}
                title={catLabel(group)}
                onClick={() => navigate(`/shop/${group}`)}
              >
                {catLabel(group)}
              </button>
            ))}
          </div>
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
          <button type="button" className="chip shop-filter-pin" aria-expanded={sortOpen} onClick={() => { setDraftSort(sort); setDraftFilters(filters); setFilterError(""); setSortOpen(true); }}>
            {t("shop.copy.filter")}{(filters.priceMin || filters.priceMax || filters.inStock || filters.minRating) ? " ·" : ""}
          </button>
          <div className="sort-menu-wrap">
            {selectedSorts.length === 0 ? <button type="button" className="chip active" onClick={() => { setDraftSort(sort); setSortOpen(true); }}>{t("shop.sortDefault")}</button> : selectedSorts.map((key) => <span key={key} className="selected-sort-wrap"><button type="button" className="chip active" onClick={() => { setDraftSort(sort); setSortOpen(true); }}>{key === "price-asc" ? t("shop.sortPriceAsc") : key === "price-desc" ? t("shop.sortPriceDesc") : key === "sales-desc" ? t("shop.sortSales") : t("shop.sortRating")}</button><button type="button" className="selected-sort-remove" aria-label={t("shop.copy.removeFilter")} onClick={() => setSort(selectedSorts.filter((item) => item !== key).join(",") || "default")}><Icon name="x" size={10} /></button></span>)}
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
      </header>

      <div ref={resultsTopRef} aria-hidden="true" style={{ height: 0 }} />

      {sortOpen ? <Sheet title={t("shop.copy.filterSort")} onClose={() => setSortOpen(false)}>
        <div className="sort-sheet-options"><button type="button" className={draftSort === "default" ? "sort-option active" : "sort-option"} onClick={() => toggleSort("default")}>{t("shop.sortDefault")}</button>{shopSortOptions.map((key) => (
          <button key={key} type="button" role="checkbox" aria-checked={draftSorts.includes(key)} className={draftSorts.includes(key) ? "sort-option active" : "sort-option"} onClick={() => toggleSort(key)}>
            <span className="sort-check">{draftSorts.includes(key) ? "✓" : ""}</span> {key === "price-asc" ? t("shop.sortPriceAsc") : key === "price-desc" ? t("shop.sortPriceDesc") : key === "sales-desc" ? t("shop.sortSales") : t("shop.sortRating")}
          </button>
        ))}</div>
        <section className="shop-filter-section"><h3>{t("shop.copy.priceRange")}</h3><div className="shop-price-range"><label>{t("shop.copy.min")}<input type="number" inputMode="numeric" min="0" value={draftFilters.priceMin} onChange={(e)=>setDraftFilters(v=>({...v,priceMin:e.target.value}))} placeholder="0" /></label><span>—</span><label>{t("shop.copy.max")}<input type="number" inputMode="numeric" min="0" value={draftFilters.priceMax} onChange={(e)=>setDraftFilters(v=>({...v,priceMax:e.target.value}))} placeholder="∞" /></label></div></section>
        <section className="shop-filter-section"><h3>{t("shop.copy.availability")}</h3><button type="button" role="checkbox" aria-checked={draftFilters.inStock} className={draftFilters.inStock?"sort-option active":"sort-option"} onClick={()=>setDraftFilters(v=>({...v,inStock:!v.inStock}))}><span className="sort-check">{draftFilters.inStock?"✓":""}</span>{t("shop.copy.inStockOnly")}</button></section>
        <section className="shop-filter-section"><h3>{t("shop.copy.minimumRating")}</h3><div className="shop-rating-options">{[0,3,4,5].map((rating)=><button type="button" key={rating} className={draftFilters.minRating===rating?"chip active":"chip"} aria-pressed={draftFilters.minRating===rating} onClick={()=>setDraftFilters(v=>({...v,minRating:rating}))}>{rating===0?t("shop.copy.any"): `${rating} ★+`}</button>)}</div></section>
        {filterError ? <p className="form-error">{filterError}</p> : null}
        <div className="shop-filter-actions"><button type="button" className="secondary" onClick={()=>{setDraftSort("default");setDraftFilters(defaultFilters);setFilterError("")}}>{t("shop.copy.reset")}</button><button type="button" className="primary sort-done" onClick={()=>{setSort(draftSort);applyFilters()}}>{t("shop.copy.apply")}</button></div>
      </Sheet> : null}

      {categoryLoading ? (
        <ProductLoadingSkeleton
          layout={view}
          count={view === "grid" ? 6 : 4}
          label={t("shop.copy.loadingProducts")}
        />
      ) : null}

      {!categoryLoading && !loadingPage && listingError ? <div className="state-card"><p>{t("shop.copy.productsCouldNotBeLoaded")}</p><button type="button" className="secondary" onClick={()=>setRetryKey(v=>v+1)}>{t("shop.copy.retry")}</button></div> : null}
      {!categoryLoading && !loadingPage && total === 0 && !listingError ? <div className="state-card empty-copy"><p>{t("shop.empty")}</p><button type="button" className="secondary" onClick={()=>{setQuery("");setFilters(defaultFilters);setSort("default")}}>{t("shop.copy.clearSearchAndFilters")}</button></div> : null}

      {!categoryLoading && shown.length > 0 && view === "grid" ? (
        <div className="product-grid">
          {shown.map((product, index) => (
            <button
              key={product.id}
              type="button"
              className="glass product-card"
              onClick={(event) => {
                rememberProducts([product]);
                openProduct(product.id, event.currentTarget.querySelector("img"));
              }}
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
                  <span style={product.featured ? { color: "var(--amber)", fontWeight: 600 } : undefined}>
                    {product.featured ? t("shop.copy.featured") : catLabel(product.category)}
                  </span>{" "}
                  · {productText(product, "summary")}
                </p>
                <div className="product-card-foot">
                  <span className="product-card-price">{formatPrice(product.price)}</span>
                  <span className="product-card-stock">
                    {t("shop.copy.nSold", { n: soldCount(product.id) })}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {!categoryLoading && shown.length > 0 && view === "list" ? (
        <div className="product-list">
          {shown.map((product, index) => (
            <button
              key={product.id}
              type="button"
              className="glass product-list-card"
              onClick={(event) => {
                rememberProducts([product]);
                openProduct(product.id, event.currentTarget.querySelector("img"));
              }}
            >
              <SmartImage className="product-list-img" src={product.image} alt={productText(product, "name")} width={108} height={108} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} sizes="108px" />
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
                      {t("shop.copy.featured")}
                    </span>
                  ) : null}
                </div>
                <div className="product-list-foot">
                  <span className="product-list-price">{formatPrice(product.price)}</span>
                  <span className="product-list-stock">
                    {t("shop.copy.nSold", { n: soldCount(product.id) })}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {!categoryLoading && total > 0 ? (
        <div
          className={`product-pagination-loading${loadingMore ? " is-loading" : ""}`}
          role={loadingMore ? "status" : undefined}
          aria-live={loadingMore ? "polite" : undefined}
        >
          {loadingMore ? <><LoadingMark /><span>{t("shop.copy.loadingMoreProducts")}</span></> : null}
        </div>
      ) : null}

      {!categoryLoading && total > 0 && hasMore ? (
        <div ref={sentinelRef} className="product-load-sentinel" aria-hidden="true" />
      ) : null}
      {loadMoreError ? <div className="product-load-more-error"><span>{t("shop.copy.couldNotLoadMore")}</span><button type="button" className="text-btn" onClick={()=>void retryMore()} disabled={loadingMore}>{loadingMore?t("shop.copy.retrying"):t("shop.copy.retry")}</button></div> : null}
      <BackToTop />
    </Screen>
  );
}
