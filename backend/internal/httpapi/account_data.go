package httpapi

import (
	"errors"
	"net/http"
	"strconv"

	"velnora/backend/internal/store"
)

func (s *Server) requireCustomer(w http.ResponseWriter, r *http.Request) (store.CustomerUser, bool) {
	user, ok := s.customerFromRequest(r)
	if !ok {
		writeTokenError(w, r)
		return store.CustomerUser{}, false
	}
	return user, true
}

func (s *Server) updateOwnProfile(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	var body UpdateCustomerRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请把资料填完整")
		return
	}
	saved, err := s.store.UpdateCustomer(user.ID, body.Phone, body.Nickname, body.Password)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			writeStoreError(w, r, err)
			return
		}
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	if body.Password != "" {
		if err := s.store.RevokeCustomerSessions(user.ID, extractToken(r)); err != nil {
			writeStoreError(w, r, err)
			return
		}
	}
	writeJSON(w, http.StatusOK, store.CustomerUser{ID: saved.ID, Phone: saved.Phone, Nickname: saved.Nickname})
}

func (s *Server) listAddresses(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	list, err := s.store.ListAddresses(user.ID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) saveAddress(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	var body store.SavedAddress
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请把收货信息填完整")
		return
	}
	saved, err := s.store.SaveAddress(user.ID, body)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, saved)
}

func (s *Server) defaultAddress(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	var body struct {
		ID string `json:"id"`
	}
	if err := decode(w, r, &body); err != nil || body.ID == "" {
		writeError(w, r, http.StatusBadRequest, "请选择地址")
		return
	}
	if err := s.store.SetDefaultAddress(user.ID, body.ID); err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, OkResponse{OK: true})
}

func (s *Server) listFavorites(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	list, err := s.store.ListFavorites(user.ID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) replaceFavorites(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	var body struct {
		IDs []string `json:"ids"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "收藏没能保存")
		return
	}
	list, err := s.store.ReplaceFavorites(user.ID, body.IDs)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) listCart(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	list, err := s.store.ListCart(user.ID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) replaceCart(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	var body struct {
		Items []store.CartLine `json:"items"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "购物车没能保存")
		return
	}
	list, err := s.store.ReplaceCart(user.ID, body.Items)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) listNotices(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	list, err := s.store.ListNotices(user.ID)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) readNotices(w http.ResponseWriter, r *http.Request) {
	user, ok := s.requireCustomer(w, r)
	if !ok {
		return
	}
	var body struct {
		ID  string `json:"id"`
		All bool   `json:"all"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "没能标成已读")
		return
	}
	if err := s.store.MarkNoticeRead(user.ID, body.ID, body.All); err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, OkResponse{OK: true})
}

func (s *Server) adminCustomerActivity(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, r, http.StatusNotFound, "没有找到")
		return
	}
	activity, err := s.store.CustomerActivity(id)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, activity)
}
