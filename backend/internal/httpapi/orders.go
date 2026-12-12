package httpapi

import (
	"errors"
	"net/http"

	"velnora/backend/internal/store"
)

func (s *Server) createOrder(w http.ResponseWriter, r *http.Request) {
	var body CreateOrderRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请把订单填完整")
		return
	}
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	order, err := s.store.CreateOrder(body.Items, body.Contact, user.ID, body.CouponID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, order)
}

func (s *Server) myOrders(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	writeJSON(w, http.StatusOK, s.store.OrdersOfUser(user.ID))
}

func (s *Server) order(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	order, err := s.store.Order(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	if order.UserID != user.ID {
		writeError(w, r, http.StatusNotFound, "没有这单")
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) confirmOrder(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	order, err := s.store.ConfirmReceipt(r.PathValue("id"), user.ID)
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, r, http.StatusNotFound, "没有这单")
		return
	}
	if err != nil {
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) cancelOrder(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	var body OrderReasonRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请填写取消原因")
		return
	}
	order, err := s.store.CancelOrder(r.PathValue("id"), user.ID, body.Reason)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) requestReturn(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return
	}
	var body OrderReasonRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请填写售后原因")
		return
	}
	order, err := s.store.RequestReturn(r.PathValue("id"), user.ID, body.Reason)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, order)
}
