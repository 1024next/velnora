package httpapi

import (
	"errors"
	"net/http"

	"velnora/backend/internal/store"
)

func (s *Server) createOrder(w http.ResponseWriter, r *http.Request) {
	var body CreateOrderRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请把订单填完整")
		return
	}
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "请先登录再下单")
		return
	}
	order, err := s.store.CreateOrder(body.Items, body.Contact, user.ID)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, order)
}

func (s *Server) myOrders(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "请先登录")
		return
	}
	writeJSON(w, http.StatusOK, s.store.OrdersOfUser(user.ID))
}

func (s *Server) order(w http.ResponseWriter, r *http.Request) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "请先登录")
		return
	}
	order, err := s.store.Order(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, err)
		return
	}
	if order.UserID != user.ID {
		writeError(w, http.StatusNotFound, "没有这单")
		return
	}
	writeJSON(w, http.StatusOK, order)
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
