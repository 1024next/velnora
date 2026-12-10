package httpapi

import (
	"net/http"

	"velnora/backend/internal/store"
)

func (s *Server) adminCatalog(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, s.store.Catalog())
}

func (s *Server) adminProducts(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, s.store.Catalog().Products)
}

func (s *Server) adminOrders(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, s.store.Orders())
}

func (s *Server) adminOrderStatus(w http.ResponseWriter, r *http.Request) {
	var body UpdateOrderStatusRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请填写状态")
		return
	}
	order, err := s.store.UpdateStatus(r.PathValue("id"), body.Status)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) adminCreateProduct(w http.ResponseWriter, r *http.Request) {
	var product store.Product
	if err := decode(w, r, &product); err != nil {
		writeError(w, http.StatusBadRequest, "请把商品填完整")
		return
	}
	saved, err := s.store.SaveProduct(product.ID, product, true)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, saved)
}

func (s *Server) adminUpdateProduct(w http.ResponseWriter, r *http.Request) {
	var product store.Product
	if err := decode(w, r, &product); err != nil {
		writeError(w, http.StatusBadRequest, "请把商品填完整")
		return
	}
	saved, err := s.store.SaveProduct(r.PathValue("id"), product, false)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, saved)
}

func (s *Server) adminDeleteProduct(w http.ResponseWriter, r *http.Request) {
	if err := s.store.DeleteProduct(r.PathValue("id")); err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, OkResponse{OK: true})
}

func (s *Server) adminUpdateShop(w http.ResponseWriter, r *http.Request) {
	var shop store.Shop
	if err := decode(w, r, &shop); err != nil {
		writeError(w, http.StatusBadRequest, "请把店铺信息填完整")
		return
	}
	saved, err := s.store.UpdateShop(shop)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, saved)
}

func (s *Server) adminUsers(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, s.store.ListAdmins())
}
