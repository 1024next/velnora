import { useEffect } from "react";
import type { Locale } from "./i18n/formatters";

export interface PageSeoConfig {
  title: string;
  description?: string;
  keywords?: string;
  canonicalPath?: string;
  siteUrl?: string;
  ogType?: "website" | "product";
  image?: string;
  locale?: Locale;
  noindex?: boolean;
  priceAmount?: string;
  priceCurrency?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const OG_LOCALE_MAP: Record<Locale, string> = {
  zh: "zh_CN",
  en: "en_US",
  vi: "vi_VN",
};

export function resolveSiteOrigin(siteUrl?: string): string {
  const cleaned = siteUrl?.trim().replace(/\/+$/, "");
  if (cleaned && /^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return "https://velnorashop.duckdns.org";
}

export function resolveAbsoluteUrl(origin: string, raw?: string): string {
  const value = raw?.trim() ?? "";
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${origin}${value.startsWith("/") ? value : `/${value}`}`;
}

function setMetaTag(attr: "name" | "property", key: string, content?: string) {
  const selector = `meta[${attr}="${key}"]`;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  const trimmed = content?.trim() ?? "";
  if (!trimmed) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", trimmed);
}

function setCanonicalLink(href?: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function setJsonLd(data?: Record<string, unknown> | Array<Record<string, unknown>>) {
  const id = "velnora-seo-jsonld";
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!data || (Array.isArray(data) && data.length === 0)) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("script");
    el.id = id;
    el.type = "application/ld+json";
    document.head.appendChild(el);
  }
  const payload = Array.isArray(data)
    ? { "@context": "https://schema.org", "@graph": data }
    : { "@context": "https://schema.org", ...data };
  el.textContent = JSON.stringify(payload);
}

export function usePageSeo(config: PageSeoConfig) {
  const jsonLdSerialized = config.jsonLd ? JSON.stringify(config.jsonLd) : "";

  useEffect(() => {
    const origin = resolveSiteOrigin(config.siteUrl);
    const canonicalUrl = config.canonicalPath
      ? resolveAbsoluteUrl(origin, config.canonicalPath)
      : typeof window !== "undefined"
        ? `${origin}${window.location.pathname}`
        : origin;
    const absImage = resolveAbsoluteUrl(origin, config.image);
    const title = config.title.trim() || "Velnora";
    const description = config.description?.trim() ?? "";

    document.title = title;
    setMetaTag("name", "description", description);
    setMetaTag("name", "keywords", config.keywords);
    setMetaTag("name", "robots", config.noindex ? "noindex, nofollow" : "index, follow");
    setCanonicalLink(config.noindex ? undefined : canonicalUrl);

    setMetaTag("property", "og:site_name", "Velnora");
    setMetaTag("property", "og:type", config.ogType ?? "website");
    setMetaTag("property", "og:title", title);
    setMetaTag("property", "og:description", description);
    setMetaTag("property", "og:url", canonicalUrl);
    setMetaTag("property", "og:image", absImage);
    if (config.locale) {
      setMetaTag("property", "og:locale", OG_LOCALE_MAP[config.locale]);
    }

    setMetaTag("property", "product:price:amount", config.priceAmount);
    setMetaTag("property", "product:price:currency", config.priceCurrency);

    setMetaTag("name", "twitter:card", absImage ? "summary_large_image" : "summary");
    setMetaTag("name", "twitter:title", title);
    setMetaTag("name", "twitter:description", description);
    setMetaTag("name", "twitter:image", absImage);

    setJsonLd(config.jsonLd);
  }, [
    config.title,
    config.description,
    config.keywords,
    config.canonicalPath,
    config.siteUrl,
    config.ogType,
    config.image,
    config.locale,
    config.noindex,
    config.priceAmount,
    config.priceCurrency,
    jsonLdSerialized,
  ]);
}
