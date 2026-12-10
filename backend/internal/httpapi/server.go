package httpapi

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"

	"velnora/backend/internal/store"
)

type Server struct {
	store *store.Store
}

func New(data *store.Store) *Server {
	return &Server{store: data}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.health)
	mux.HandleFunc("GET /api/catalog", s.catalog)
	mux.HandleFunc("GET /api/products", s.products)
	mux.HandleFunc("GET /api/products/{id}", s.product)
	mux.HandleFunc("GET /api/products/{id}/reviews", s.productReviews)
	mux.HandleFunc("GET /api/products/{id}/review-eligibility", s.reviewEligibility)
	mux.HandleFunc("POST /api/products/{id}/reviews", s.addProductReview)
	mux.HandleFunc("POST /api/orders", s.createOrder)
	mux.HandleFunc("GET /api/orders/{id}", s.order)
	mux.HandleFunc("POST /api/orders/{id}/confirm", s.confirmOrder)

	mux.HandleFunc("POST /api/auth/login", s.userLogin)
	mux.HandleFunc("POST /api/auth/register", s.userRegister)
	mux.HandleFunc("POST /api/auth/logout", s.userLogout)
	mux.HandleFunc("GET /api/auth/me", s.userMe)

	mux.HandleFunc("POST /api/admin/login", s.adminLogin)
	mux.HandleFunc("POST /api/admin/register", s.adminRegister)
	mux.HandleFunc("POST /api/admin/logout", s.adminLogout)
	mux.HandleFunc("GET /api/admin/me", s.adminMe)

	mux.HandleFunc("GET /api/admin/catalog", s.admin(s.adminCatalog))
	mux.HandleFunc("GET /api/admin/products", s.admin(s.adminProducts))
	mux.HandleFunc("GET /api/admin/orders", s.admin(s.adminOrders))
	mux.HandleFunc("PATCH /api/admin/orders/{id}", s.admin(s.adminOrderStatus))
	mux.HandleFunc("POST /api/admin/products", s.admin(s.adminCreateProduct))
	mux.HandleFunc("PUT /api/admin/products/{id}", s.admin(s.adminUpdateProduct))
	mux.HandleFunc("DELETE /api/admin/products/{id}", s.admin(s.adminDeleteProduct))
	mux.HandleFunc("PUT /api/admin/shop", s.admin(s.adminUpdateShop))
	mux.HandleFunc("GET /api/admin/users", s.admin(s.adminUsers))
	mux.HandleFunc("GET /api/admin/reviews", s.admin(s.adminReviews))
	mux.HandleFunc("DELETE /api/admin/reviews/{id}", s.admin(s.adminDeleteReview))
	mux.HandleFunc("GET /api/support/messages", s.supportMessages)
	mux.HandleFunc("POST /api/support/messages", s.postSupportMessage)
	mux.HandleFunc("GET /api/admin/support/threads", s.admin(s.adminSupportThreads))
	mux.HandleFunc("GET /api/admin/support/messages/{sessionId}", s.admin(s.adminSupportMessages))
	mux.HandleFunc("POST /api/admin/support/messages/{sessionId}", s.admin(s.adminReplySupport))
	mux.HandleFunc("POST /api/admin/upload", s.admin(s.adminUpload))
	mux.Handle("GET /uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir(uploadDir))))
	return logRequests(cors(mux))
}

func (s *Server) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) catalog(w http.ResponseWriter, r *http.Request) {
	lang := requestLocale(r)
	cat := s.store.Catalog()
	localized := make([]store.Product, len(cat.Products))
	for i, p := range cat.Products {
		localized[i] = localizeProduct(p, lang)
	}
	cat.Products = localized
	writeJSON(w, http.StatusOK, cat)
}

func (s *Server) products(w http.ResponseWriter, r *http.Request) {
	lang := requestLocale(r)
	list := s.store.Catalog().Products
	localized := make([]store.Product, len(list))
	for i, p := range list {
		localized[i] = localizeProduct(p, lang)
	}
	writeJSON(w, http.StatusOK, localized)
}

func (s *Server) product(w http.ResponseWriter, r *http.Request) {
	product, err := s.store.Product(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, localizeProduct(product, requestLocale(r)))
}

func (s *Server) productReviews(w http.ResponseWriter, r *http.Request) {
	reviews, err := s.store.Reviews(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, reviews)
}

func (s *Server) addProductReview(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Author  string `json:"author"`
		Rating  int    `json:"rating"`
		Content string `json:"content"`
	}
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

func (s *Server) createOrder(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Items   []store.ItemIn `json:"items"`
		Contact store.Contact  `json:"contact"`
	}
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

func (s *Server) order(w http.ResponseWriter, r *http.Request) {
	order, err := s.store.Order(r.PathValue("id"))
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) userLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Phone    string `json:"phone"`
		Password string `json:"password"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请填写手机号和密码")
		return
	}
	token, user, err := s.store.LoginCustomer(body.Phone, body.Password)
	if err != nil {
		writeError(w, http.StatusUnauthorized, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"token": token, "user": user})
}

func (s *Server) userRegister(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Phone    string `json:"phone"`
		Password string `json:"password"`
		Nickname string `json:"nickname"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请填写注册信息")
		return
	}
	token, user, err := s.store.RegisterCustomer(body.Phone, body.Password, body.Nickname)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"token": token, "user": user})
}

func (s *Server) userLogout(w http.ResponseWriter, r *http.Request) {
	s.store.LogoutCustomer(extractToken(r))
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) userMe(w http.ResponseWriter, r *http.Request) {
	user, err := s.store.VerifyCustomerToken(extractToken(r))
	if err != nil {
		writeError(w, http.StatusUnauthorized, "未登录")
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (s *Server) adminLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请填写账号和密码")
		return
	}
	token, user, err := s.store.LoginAdmin(body.Username, body.Password)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"token": token, "user": user})
}

func (s *Server) adminRegister(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := decode(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "请填写账号和密码")
		return
	}
	token, user, err := s.store.RegisterAdmin(body.Username, body.Password)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"token": token, "user": user})
}

func (s *Server) adminLogout(w http.ResponseWriter, r *http.Request) {
	s.store.LogoutAdmin(extractToken(r))
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) adminMe(w http.ResponseWriter, r *http.Request) {
	user, err := s.store.VerifyAdminToken(extractToken(r))
	if err != nil {
		writeError(w, http.StatusUnauthorized, "请先登录")
		return
	}
	writeJSON(w, http.StatusOK, user)
}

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
	var body struct {
		Status string `json:"status"`
	}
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
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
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

func (s *Server) admin(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if _, err := s.store.VerifyAdminToken(extractToken(r)); err != nil {
			writeError(w, http.StatusUnauthorized, "请先登录")
			return
		}
		next(w, r)
	}
}

func extractToken(r *http.Request) string {
	auth := strings.TrimSpace(r.Header.Get("Authorization"))
	if strings.HasPrefix(auth, "Bearer ") {
		return strings.TrimSpace(strings.TrimPrefix(auth, "Bearer "))
	}
	return strings.TrimSpace(r.Header.Get("X-Admin-Token"))
}

func decode(w http.ResponseWriter, r *http.Request, dest any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	return decoder.Decode(dest)
}

func writeStoreError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, store.ErrUnauthorized):
		writeError(w, http.StatusUnauthorized, err.Error())
	case errors.Is(err, store.ErrUserExists):
		writeError(w, http.StatusConflict, err.Error())
	case errors.Is(err, store.ErrInvalid), errors.Is(err, store.ErrStock):
		writeError(w, http.StatusBadRequest, err.Error())
	default:
		writeError(w, http.StatusBadRequest, err.Error())
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token, X-Locale")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		recorder := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(recorder, r)
		log.Printf("%s %s %d", r.Method, r.URL.Path, recorder.status)
	})
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(status int) {
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}
