package httpapi

import (
	"errors"
	"net/http"
	"strconv"

	"velnora/backend/internal/store"
)

// customerFromRequest resolves the logged-in customer from the Bearer token.
func (s *Server) customerFromRequest(r *http.Request) (store.CustomerUser, bool) {
	user, err := s.store.VerifyCustomerToken(extractToken(r))
	if err != nil {
		return store.CustomerUser{}, false
	}
	return user, true
}

func (s *Server) reviewEligibility(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeJSON(w, http.StatusOK, map[string]any{"canReview": false, "reason": store.ReviewLogin})
		return
	}
	reason := s.store.ReviewEligibility(user.ID, r.PathValue("id"))
	writeJSON(w, http.StatusOK, map[string]any{"canReview": reason == store.ReviewOK, "reason": reason})
}

func (s *Server) confirmOrder(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "请先登录")
		return
	}
	order, err := s.store.ConfirmReceipt(r.PathValue("id"), user.ID)
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "没有这单")
		return
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, order)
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
