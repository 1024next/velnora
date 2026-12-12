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

func paginateProducts(r *http.Request, list []store.Product, lang string, sales map[string]int, ratings map[string]float64) paginatedProducts {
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
	priceMin, minErr := strconv.Atoi(q.Get("priceMin"))
	if minErr != nil {
		priceMin = 0
	}
	priceMax, maxErr := strconv.Atoi(q.Get("priceMax"))
	if maxErr != nil {
		priceMax = 0
	}
	minRating, _ := strconv.ParseFloat(q.Get("minRating"), 64)
	inStock := q.Get("inStock") == "1"
	excludeFeatured := q.Get("excludeFeatured") == "1"

	filtered := make([]store.Product, 0, len(list))
	for _, raw := range list {
		if excludeFeatured && raw.Featured {
			continue
		}
		if catFilter != "" && catFilter != "all" && raw.Category != catFilter {
			continue
		}
		p := localizeProduct(raw, lang)
		if priceMin > 0 && p.Price < priceMin {
			continue
		}
		if priceMax > 0 && p.Price > priceMax {
			continue
		}
		if inStock && p.Stock <= 0 {
			continue
		}
		if minRating > 0 && ratings[raw.ID] < minRating {
			continue
		}
		if needle != "" {
			haystack := strings.ToLower(p.Name + " " + p.Series + " " + p.Summary + " " + p.Note + " " + p.Scent + " " + p.CategoryLabel + " " + raw.Name + " " + raw.NameEn)
			if !strings.Contains(haystack, needle) {
				continue
			}
		}
		filtered = append(filtered, p)
	}

	sortKeys := strings.Split(sortBy, ",")
	sort.SliceStable(filtered, func(i, j int) bool {
		for _, key := range sortKeys {
			var left, right float64
			switch key {
			case "price-asc":
				left, right = -float64(filtered[i].Price), -float64(filtered[j].Price)
			case "price-desc":
				left, right = float64(filtered[i].Price), float64(filtered[j].Price)
			case "sales-desc":
				left, right = float64(sales[filtered[i].ID]), float64(sales[filtered[j].ID])
			case "rating-desc":
				left, right = ratings[filtered[i].ID], ratings[filtered[j].ID]
			default:
				continue
			}
			if left != right {
				return left > right
			}
		}
		return false
	})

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

func (s *Server) shopInfo(w http.ResponseWriter, r *http.Request) {
	shop, err := s.store.Shop()
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, shop)
}

func (s *Server) products(w http.ResponseWriter, r *http.Request) {
	lang := requestLocale(r)
	sales, ratings := s.productSortMetrics(r)
	paged := paginateProducts(r, s.store.Catalog().Products, lang, sales, ratings)
	writeJSON(w, http.StatusOK, paged)
}

func (s *Server) featuredProducts(w http.ResponseWriter, r *http.Request) {
	products, err := s.store.FeaturedProducts()
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	lang := requestLocale(r)
	featured := make([]store.Product, 0, 5)
	for _, product := range products {
		if !product.Featured {
			continue
		}
		featured = append(featured, localizeProduct(product, lang))
		if len(featured) == 5 {
			break
		}
	}
	writeJSON(w, http.StatusOK, featured)
}

func (s *Server) productSortMetrics(r *http.Request) (map[string]int, map[string]float64) {
	var sales map[string]int
	var ratings map[string]float64
	for _, key := range strings.Split(r.URL.Query().Get("sort"), ",") {
		switch key {
		case "sales-desc":
			if sales == nil {
				sales = s.store.ProductSales()
			}
		case "rating-desc":
			if ratings == nil {
				ratings = s.store.ProductRatings()
			}
		}
	}
	if r.URL.Query().Get("minRating") != "" && ratings == nil {
		ratings = s.store.ProductRatings()
	}
	return sales, ratings
}

func (s *Server) product(w http.ResponseWriter, r *http.Request) {
	product, err := s.store.Product(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, localizeProduct(product, requestLocale(r)))
}
