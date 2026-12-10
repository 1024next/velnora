package httpapi

import "net/http"

func (s *Server) registerOrderRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/orders", s.createOrder)
	mux.HandleFunc("GET /api/orders", s.myOrders)
	mux.HandleFunc("GET /api/orders/{id}", s.order)
	mux.HandleFunc("POST /api/orders/{id}/confirm", s.confirmOrder)
	mux.HandleFunc("GET /api/admin/orders", s.admin(s.adminOrders))
	mux.HandleFunc("PATCH /api/admin/orders/{id}", s.admin(s.adminOrderStatus))
}
