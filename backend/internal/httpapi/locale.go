package httpapi

import (
	"net/http"
	"strings"

	"velnora/backend/internal/store"
)

func requestLocale(r *http.Request) string {
	raw := strings.ToLower(strings.TrimSpace(r.Header.Get("X-Locale")))
	if raw == "" {
		raw = strings.ToLower(strings.TrimSpace(r.Header.Get("Accept-Language")))
	}
	if strings.HasPrefix(raw, "vi") {
		return "vi"
	}
	if strings.HasPrefix(raw, "en") {
		return "en"
	}
	return "zh"
}

func localizeProduct(p store.Product, lang string) store.Product {
	if lang == "en" || lang == "vi" {
		if p.NameEn != "" {
			p.Name = p.NameEn
		}
		if p.SeriesEn != "" {
			p.Series = p.SeriesEn
		}
		if p.SummaryEn != "" {
			p.Summary = p.SummaryEn
		}
		if p.NoteEn != "" {
			p.Note = p.NoteEn
		}
		if p.SeoTitleEn != "" {
			p.SeoTitle = p.SeoTitleEn
		}
		if p.SeoDescriptionEn != "" {
			p.SeoDescription = p.SeoDescriptionEn
		}
		if p.SeoKeywordsEn != "" {
			p.SeoKeywords = p.SeoKeywordsEn
		}
	}
	p.NameEn = ""
	p.SeriesEn = ""
	p.SummaryEn = ""
	p.NoteEn = ""
	p.SeoTitleEn = ""
	p.SeoDescriptionEn = ""
	p.SeoKeywordsEn = ""
	return p
}
