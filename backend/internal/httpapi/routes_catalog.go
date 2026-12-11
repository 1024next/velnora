package httpapi

import "net/http"

func (s *Server) registerCatalogRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/health", s.health)
	mux.HandleFunc("GET /api/catalog", s.products) // Legacy alias; clients use /api/products.
	mux.HandleFunc("GET /api/shop", s.shopInfo)
	mux.HandleFunc("GET /api/home/featured-products", s.featuredProducts)
	mux.HandleFunc("GET /api/products", s.products)
	mux.HandleFunc("GET /api/products/{id}", s.product)
}
