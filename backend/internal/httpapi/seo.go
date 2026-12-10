package httpapi

import (
	"encoding/xml"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type sitemapURLSet struct {
	XMLName xml.Name     `xml:"urlset"`
	Xmlns   string       `xml:"xmlns,attr"`
	ImageNS string       `xml:"xmlns:image,attr"`
	URLs    []sitemapURL `xml:"url"`
}

type sitemapURL struct {
	Loc        string         `xml:"loc"`
	LastMod    string         `xml:"lastmod,omitempty"`
	ChangeFreq string         `xml:"changefreq,omitempty"`
	Priority   string         `xml:"priority,omitempty"`
	Image      *sitemapImage  `xml:"image:image,omitempty"`
}

type sitemapImage struct {
	Loc   string `xml:"image:loc"`
	Title string `xml:"image:title,omitempty"`
}

func (s *Server) siteBaseURL(r *http.Request) string {
	shop := s.store.Catalog().Shop
	if u := strings.TrimRight(strings.TrimSpace(shop.SiteURL), "/"); u != "" {
		return u
	}
	scheme := "https"
	if proto := r.Header.Get("X-Forwarded-Proto"); proto != "" {
		scheme = proto
	} else if r.TLS == nil && (strings.HasPrefix(r.Host, "localhost") || strings.HasPrefix(r.Host, "127.0.0.1")) {
		scheme = "http"
	}
	if r.Host != "" {
		return scheme + "://" + r.Host
	}
	return "https://velnorashop.duckdns.org"
}

func resolveAbsURL(base, raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	if strings.HasPrefix(raw, "http://") || strings.HasPrefix(raw, "https://") {
		return raw
	}
	if !strings.HasPrefix(raw, "/") {
		raw = "/" + raw
	}
	return base + raw
}

func (s *Server) robotsTxt(w http.ResponseWriter, r *http.Request) {
	base := s.siteBaseURL(r)
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	_, _ = fmt.Fprintf(w, `User-agent: *
Allow: /
Allow: /shop
Allow: /product/
Disallow: /cart
Disallow: /checkout
Disallow: /account
Disallow: /orders
Disallow: /order/
Disallow: /address
Disallow: /favorites
Disallow: /notifications
Disallow: /login
Disallow: /api/admin/

Sitemap: %s/sitemap.xml
`, base)
}

func (s *Server) sitemapXML(w http.ResponseWriter, r *http.Request) {
	base := s.siteBaseURL(r)
	cat := s.store.Catalog()
	today := time.Now().UTC().Format("2006-01-02")

	urls := []sitemapURL{
		{Loc: base + "/", LastMod: today, ChangeFreq: "daily", Priority: "1.0"},
		{Loc: base + "/shop", LastMod: today, ChangeFreq: "daily", Priority: "0.9"},
		{Loc: base + "/shop/scent", LastMod: today, ChangeFreq: "weekly", Priority: "0.8"},
		{Loc: base + "/shop/tea", LastMod: today, ChangeFreq: "weekly", Priority: "0.8"},
		{Loc: base + "/shop/tableware", LastMod: today, ChangeFreq: "weekly", Priority: "0.8"},
		{Loc: base + "/shop/textile", LastMod: today, ChangeFreq: "weekly", Priority: "0.8"},
	}

	for _, p := range cat.Products {
		entry := sitemapURL{
			Loc:        fmt.Sprintf("%s/product/%s", base, p.ID),
			LastMod:    today,
			ChangeFreq: "weekly",
			Priority:   "0.9",
		}
		img := p.Image
		if img == "" && len(p.Images) > 0 {
			img = p.Images[0]
		}
		if absImg := resolveAbsURL(base, img); absImg != "" {
			title := p.Name
			if p.NameEn != "" {
				title = p.Name + " / " + p.NameEn
			}
			entry.Image = &sitemapImage{Loc: absImg, Title: title}
		}
		urls = append(urls, entry)
	}

	doc := sitemapURLSet{
		Xmlns:   "http://www.sitemaps.org/schemas/sitemap/0.9",
		ImageNS: "http://www.google.com/schemas/sitemap-image/1.1",
		URLs:    urls,
	}

	out, err := xml.MarshalIndent(doc, "", "  ")
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to build sitemap")
		return
	}
	w.Header().Set("Content-Type", "application/xml; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=1800")
	_, _ = w.Write([]byte(xml.Header))
	_, _ = w.Write(out)
}
