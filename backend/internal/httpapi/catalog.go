package httpapi

import (
	"net/http"
	"sort"
	"strconv"
	"strings"

	"velnora/backend/internal/store"
)

func (s *Server) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, HealthResponse{OK: true})
}

type paginatedProducts struct {
	Items    []store.Product `json:"items"`
	Total    int             `json:"total"`
	Page     int             `json:"page"`
	PageSize int             `json:"pageSize"`
	HasMore  bool            `json:"hasMore"`
}

func paginateProducts(r *http.Request, list []store.Product, lang string) paginatedProducts {
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	if page < 1 {
		page = 1
	}
	pageSize, _ := strconv.Atoi(q.Get("pageSize"))
	if pageSize < 1 {
		pageSize = 24
	}
	if pageSize > 100 {
		pageSize = 100
	}
	catFilter := strings.TrimSpace(q.Get("category"))
	needle := strings.ToLower(strings.TrimSpace(q.Get("q")))
	sortBy := strings.TrimSpace(q.Get("sort"))

	filtered := make([]store.Product, 0, len(list))
	for _, raw := range list {
		if catFilter != "" && catFilter != "all" && raw.Category != catFilter {
			continue
		}
		p := localizeProduct(raw, lang)
		if needle != "" {
			haystack := strings.ToLower(p.Name + " " + p.Series + " " + p.Summary + " " + p.Note + " " + p.Scent + " " + p.CategoryLabel + " " + raw.Name + " " + raw.NameEn)
			if !strings.Contains(haystack, needle) {
				continue
			}
		}
		filtered = append(filtered, p)
	}

	switch sortBy {
	case "price-asc":
		sort.SliceStable(filtered, func(i, j int) bool { return filtered[i].Price < filtered[j].Price })
	case "price-desc":
		sort.SliceStable(filtered, func(i, j int) bool { return filtered[i].Price > filtered[j].Price })
	case "stock-desc":
		sort.SliceStable(filtered, func(i, j int) bool { return filtered[i].Stock > filtered[j].Stock })
	}

	total := len(filtered)
	start := (page - 1) * pageSize
	if start > total {
		start = total
	}
	end := start + pageSize
	if end > total {
		end = total
	}
	items := filtered[start:end]
	if items == nil {
		items = []store.Product{}
	}
	return paginatedProducts{
		Items:    items,
		Total:    total,
		Page:     page,
		PageSize: pageSize,
		HasMore:  end < total,
	}
}

func (s *Server) catalog(w http.ResponseWriter, r *http.Request) {
	lang := requestLocale(r)
	cat := s.store.Catalog()
	paged := paginateProducts(r, cat.Products, lang)
	writeJSON(w, http.StatusOK, CatalogResponse{
		Shop: cat.Shop, Week: cat.Week, Products: paged.Items,
		Total: paged.Total, Page: paged.Page, PageSize: paged.PageSize, HasMore: paged.HasMore,
	})
}

func (s *Server) products(w http.ResponseWriter, r *http.Request) {
	lang := requestLocale(r)
	paged := paginateProducts(r, s.store.Catalog().Products, lang)
	writeJSON(w, http.StatusOK, paged)
}

func (s *Server) product(w http.ResponseWriter, r *http.Request) {
	product, err := s.store.Product(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, localizeProduct(product, requestLocale(r)))
}
