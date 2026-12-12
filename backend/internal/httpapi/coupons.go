package httpapi

import (
	"net/http"
	"strconv"

	"velnora/backend/internal/store"
)

func (s *Server) registerCouponRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/campaigns/welcome", s.welcomeCoupon)
	mux.HandleFunc("POST /api/campaigns/welcome/claim", s.claimWelcomeCoupon)
	mux.HandleFunc("POST /api/campaigns/{activityID}/claim", s.claimCampaignCoupon)
	mux.HandleFunc("GET /api/coupons", s.myCoupons)
	mux.HandleFunc("GET /api/admin/campaigns/welcome", s.admin(s.adminWelcomeCoupon))
	mux.HandleFunc("PUT /api/admin/campaigns/welcome", s.admin(s.adminUpdateWelcomeCoupon))
}

func (s *Server) adminWelcomeCoupon(w http.ResponseWriter, r *http.Request) {
	campaign, err := s.store.WelcomeCoupon(0)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, campaign)
}

func (s *Server) adminUpdateWelcomeCoupon(w http.ResponseWriter, r *http.Request) {
	var body store.CouponCampaign
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请求内容格式不对")
		return
	}
	campaign, err := s.store.UpdateWelcomeCoupon(body)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, campaign)
}

func (s *Server) welcomeCoupon(w http.ResponseWriter, r *http.Request) {
	user, _ := s.customerFromRequest(r)
	campaign, err := s.store.WelcomeCoupon(user.ID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, campaign)
}

func (s *Server) claimWelcomeCoupon(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	coupon, err := s.store.ClaimWelcomeCoupon(user.ID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, coupon)
}

func (s *Server) claimCampaignCoupon(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	activityID, err := strconv.ParseInt(r.PathValue("activityID"), 10, 64)
	if err != nil || activityID <= 0 {
		writeStoreError(w, r, store.ErrCouponUnavailable)
		return
	}
	coupon, err := s.store.ClaimCoupon(user.ID, activityID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, coupon)
}

func (s *Server) myCoupons(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	coupons, err := s.store.UserCoupons(user.ID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	if coupons == nil {
		coupons = []store.UserCoupon{}
	}
	writeJSON(w, http.StatusOK, coupons)
}
