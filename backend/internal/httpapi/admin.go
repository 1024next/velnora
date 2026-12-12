package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"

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
		writeError(w, r, http.StatusBadRequest, "请填写状态")
		return
	}
	if body.Status != "shipped" {
		writeError(w, r, http.StatusBadRequest, "管理员只能登记发货")
		return
	}
	var order store.Order
	order, err := s.store.ShipOrder(r.PathValue("id"), body.Carrier, body.TrackingNumber)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) adminReviewReturn(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Decision string `json:"decision"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请选择审核结果")
		return
	}
	order, err := s.store.ReviewReturn(r.PathValue("id"), body.Decision)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) adminCreateProduct(w http.ResponseWriter, r *http.Request) {
	var product store.Product
	if err := decode(w, r, &product); err != nil {
		writeError(w, r, http.StatusBadRequest, productDecodeError(err))
		return
	}
	actor, err := s.store.VerifyAdminToken(extractToken(r))
	if err != nil {
		writeTokenError(w, r)
		return
	}
	saved, err := s.store.SaveProduct(product.ID, product, true, actor)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, saved)
}

func (s *Server) adminUpdateProduct(w http.ResponseWriter, r *http.Request) {
	var product store.Product
	if err := decode(w, r, &product); err != nil {
		writeError(w, r, http.StatusBadRequest, productDecodeError(err))
		return
	}
	actor, err := s.store.VerifyAdminToken(extractToken(r))
	if err != nil {
		writeTokenError(w, r)
		return
	}
	saved, err := s.store.SaveProduct(r.PathValue("id"), product, false, actor)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, saved)
}

func productDecodeError(err error) string {
	if errors.Is(err, io.EOF) {
		return "商品请求内容为空"
	}
	var maxBytesErr *http.MaxBytesError
	if errors.As(err, &maxBytesErr) {
		return "商品请求内容超过 1 MB 限制"
	}
	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) {
		field := typeErr.Field
		if field == "" {
			field = "请求内容"
		}
		return fmt.Sprintf("商品字段 %s 类型错误：收到 %s，要求 %s", field, typeErr.Value, typeErr.Type)
	}
	var syntaxErr *json.SyntaxError
	if errors.As(err, &syntaxErr) {
		return fmt.Sprintf("商品 JSON 格式错误，错误位置：%d", syntaxErr.Offset)
	}
	const unknownFieldPrefix = "json: unknown field \""
	if strings.HasPrefix(err.Error(), unknownFieldPrefix) {
		field := strings.TrimSuffix(strings.TrimPrefix(err.Error(), unknownFieldPrefix), "\"")
		return "商品包含未识别字段：" + field
	}
	return "商品数据解析失败：" + err.Error()
}

func (s *Server) adminDeleteProduct(w http.ResponseWriter, r *http.Request) {
	if err := s.store.DeleteProduct(r.PathValue("id")); err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, OkResponse{OK: true})
}

func (s *Server) adminUpdateShop(w http.ResponseWriter, r *http.Request) {
	var shop store.Shop
	if err := decode(w, r, &shop); err != nil {
		writeError(w, r, http.StatusBadRequest, "请把店铺信息填完整")
		return
	}
	saved, err := s.store.UpdateShop(shop)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, saved)
}

func (s *Server) adminUsers(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, s.store.ListAdmins())
}

func (s *Server) adminUpdateRole(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, r, http.StatusBadRequest, "无效的管理员编号")
		return
	}
	var body struct {
		Role string `json:"role"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请选择角色")
		return
	}
	actor, err := s.store.VerifyAdminToken(extractToken(r))
	if err != nil {
		writeTokenError(w, r)
		return
	}
	user, err := s.store.UpdateAdminRole(id, body.Role, actor)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	if err := s.store.LogAdminAction(actor, "admin.role.update", "admin", strconv.FormatInt(id, 10), body.Role, clientIP(r)); err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (s *Server) adminCustomers(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.ListCustomers()
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "加载客户失败")
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) adminUpdateCustomer(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, r, http.StatusNotFound, "没有找到")
		return
	}
	var body UpdateCustomerRequest
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请把客户信息填完整")
		return
	}
	saved, err := s.store.UpdateCustomer(id, body.Phone, body.Nickname, body.Password)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			writeStoreError(w, r, err)
			return
		}
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	if body.Password != "" {
		if err := s.store.RevokeCustomerSessions(id, ""); err != nil {
			writeStoreError(w, r, err)
			return
		}
	}
	writeJSON(w, http.StatusOK, saved)
}

func (s *Server) adminSendNotification(w http.ResponseWriter, r *http.Request) {
	var body struct {
		TitleZh      string  `json:"titleZh"`
		TitleEn      string  `json:"titleEn"`
		TitleVi      string  `json:"titleVi"`
		BodyZh       string  `json:"bodyZh"`
		BodyEn       string  `json:"bodyEn"`
		BodyVi       string  `json:"bodyVi"`
		Link         string  `json:"link"`
		AllCustomers bool    `json:"allCustomers"`
		CustomerIDs  []int64 `json:"customerIds"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, r, http.StatusBadRequest, "请填写通知内容")
		return
	}
	actor, err := s.store.VerifyAdminToken(extractToken(r))
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	result, err := s.store.SendNotice(store.Notice{
		TitleZh: body.TitleZh,
		TitleEn: body.TitleEn,
		TitleVi: body.TitleVi,
		BodyZh:  body.BodyZh,
		BodyEn:  body.BodyEn,
		BodyVi:  body.BodyVi,
		Link:    body.Link,
	}, body.AllCustomers, body.CustomerIDs, actor)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) adminNotificationHistory(w http.ResponseWriter, r *http.Request) {
	items, err := s.store.ListSentNotifications()
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (s *Server) adminNotificationRecipients(w http.ResponseWriter, r *http.Request) {
	items, err := s.store.NotificationRecipients(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (s *Server) adminInventoryMovements(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	items, err := s.store.InventoryMovements(r.URL.Query().Get("productId"), limit)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (s *Server) adminOperationsReport(w http.ResponseWriter, r *http.Request) {
	report, err := s.store.OperationsReport(r.URL.Query().Get("startDate"), r.URL.Query().Get("endDate"))
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, report)
}

func (s *Server) adminAuditLogs(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	items, err := s.store.AdminAuditLogs(limit)
	if err != nil {
		writeStoreError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, items)
}
