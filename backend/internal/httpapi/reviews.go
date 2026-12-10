package httpapi

import (
	"net/http"
	"strconv"

	"velnora/backend/internal/store"
)

func (s *Server) productReviews(w http.ResponseWriter, r *http.Request) {
	reviews, err := s.store.Reviews(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, reviews)
}

func (s *Server) addProductReview(w http.ResponseWriter, r *http.Request) {
	var body CreateReviewRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请填写评价内容")
		return
	}
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "请先登录再评价")
		return
	}
	if s.store.ReviewEligibility(user.ID, r.PathValue("id")) != store.ReviewOK {
		writeError(w, http.StatusForbidden, "确认收货后才能评价")
		return
	}
	review, err := s.store.AddReview(r.PathValue("id"), user.Nickname, body.Rating, body.Content)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, review)
}

func (s *Server) reviewEligibility(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeJSON(w, http.StatusOK, ReviewEligibilityResponse{CanReview: false, Reason: store.ReviewLogin})
		return
	}
	reason := s.store.ReviewEligibility(user.ID, r.PathValue("id"))
	writeJSON(w, http.StatusOK, ReviewEligibilityResponse{CanReview: reason == store.ReviewOK, Reason: reason})
}

func (s *Server) adminReviews(w http.ResponseWriter, _ *http.Request) {
	reviews, err := s.store.AllReviews()
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, reviews)
}

func (s *Server) adminDeleteReview(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "无效的评价 ID")
		return
	}
	if err := s.store.DeleteReview(id); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
