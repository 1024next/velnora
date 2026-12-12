package httpapi

import "net/http"

func (s *Server) registerReviewRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/products/{id}/reviews", s.productReviews)
	mux.HandleFunc("GET /api/products/{id}/review-eligibility", s.reviewEligibility)
	mux.HandleFunc("POST /api/products/{id}/reviews", s.addProductReview)
	mux.HandleFunc("GET /api/admin/reviews", s.admin(s.adminReviews))
	mux.HandleFunc("DELETE /api/admin/reviews/{id}", s.admin(s.adminDeleteReview))
	mux.HandleFunc("PATCH /api/admin/reviews/{id}", s.admin(s.adminModerateReview))
}
