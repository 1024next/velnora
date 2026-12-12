package httpapi

import (
	"encoding/json"
	"errors"
	"io"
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
	s.registerCatalogRoutes(mux)
	s.registerReviewRoutes(mux)
	s.registerOrderRoutes(mux)
	s.registerCouponRoutes(mux)
	s.registerCustomerAuthRoutes(mux)
	s.registerAdminRoutes(mux)
	s.registerSupportRoutes(mux)
	mux.Handle("GET /uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir(uploadDir))))
	mux.HandleFunc("GET /robots.txt", s.robotsTxt)
	mux.HandleFunc("GET /sitemap.xml", s.sitemapXML)
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, r, http.StatusNotFound, "没有找到")
	})
	return logRequests(cors(mux))
}

func (s *Server) admin(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, err := s.store.VerifyAdminToken(extractToken(r))
		if err != nil {
			writeTokenError(w, r)
			return
		}
		if !adminCanAccess(user.Role, r.Method, r.URL.Path) {
			writeError(w, r, http.StatusForbidden, "当前角色没有此操作权限")
			return
		}
		recorder := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next(recorder, r)
		if recorder.status >= 200 && recorder.status < 300 && (r.Method == http.MethodPost || r.Method == http.MethodPut || r.Method == http.MethodPatch || r.Method == http.MethodDelete) && !strings.Contains(r.URL.Path, "/role") && !(strings.HasPrefix(r.URL.Path, "/api/admin/reviews/") && r.Method == http.MethodPatch) {
			parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/")
			target := ""
			if len(parts) > 0 {
				target = parts[len(parts)-1]
			}
			if err := s.store.LogAdminAction(user, strings.ToLower(r.Method)+" "+r.URL.Path, "admin_action", target, "", clientIP(r)); err != nil {
				log.Printf("admin audit log failed: %v", err)
			}
		}
	}
}

func adminCanAccess(role, method, path string) bool {
	if role == store.RoleSuperAdmin {
		return true
	}
	if role == store.RoleAdmin {
		return !strings.HasPrefix(path, "/api/admin/admins")
	}
	if role == store.RoleOperator {
		if path == "/api/admin/audit-logs" {
			return false
		}
		if strings.HasPrefix(path, "/api/admin/reviews/") {
			return method == http.MethodPatch
		}
		return strings.HasPrefix(path, "/api/admin/products") || strings.HasPrefix(path, "/api/admin/orders") || strings.HasPrefix(path, "/api/admin/reviews") || strings.HasPrefix(path, "/api/admin/notifications") || strings.HasPrefix(path, "/api/admin/inventory") || strings.HasPrefix(path, "/api/admin/reports")
	}
	if role == store.RoleSupport {
		return strings.HasPrefix(path, "/api/admin/support/") || path == "/api/admin/support/threads"
	}
	return false
}

func writeTokenError(w http.ResponseWriter, r *http.Request) {
	code := "TOKEN_INVALID"
	message := store.ErrTokenInvalid.Error()
	if extractToken(r) == "" {
		code = "TOKEN_MISSING"
		message = store.ErrTokenMissing.Error()
	}
	writeErrorWithCode(w, r, http.StatusUnauthorized, code, message)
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
	if err := decoder.Decode(dest); err != nil {
		return err
	}
	var extra any
	if err := decoder.Decode(&extra); !errors.Is(err, io.EOF) {
		if err != nil {
			return err
		}
		return errors.New("request body must contain one JSON value")
	}
	return nil
}

func writeStoreError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeError(w, r, http.StatusNotFound, err.Error())
	case errors.Is(err, store.ErrUnauthorized):
		writeError(w, r, http.StatusUnauthorized, err.Error())
	case errors.Is(err, store.ErrUserExists):
		writeError(w, r, http.StatusConflict, err.Error())
	case errors.Is(err, store.ErrInvalid), errors.Is(err, store.ErrStock):
		writeError(w, r, http.StatusBadRequest, err.Error())
	case errors.Is(err, store.ErrCouponUnavailable), errors.Is(err, store.ErrCouponMinimumSpend):
		writeError(w, r, http.StatusConflict, err.Error())
	case errors.Is(err, store.ErrOrderTransition):
		writeError(w, r, http.StatusConflict, err.Error())
	default:
		log.Printf("api internal error: %v", err)
		writeError(w, r, http.StatusInternalServerError, "服务暂时不可用")
	}
}

func writeError(w http.ResponseWriter, r *http.Request, status int, message string) {
	locale := requestLocale(r)
	localized := localizeErrorMessage(locale, status, message)
	w.Header().Set("Content-Language", locale)
	writeAPIResponse(w, status, errorCode(status, ""), nil, localized)
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	writeAPIResponse(w, status, apiSuccessCode, value, "")
}

func writeAPIResponse(w http.ResponseWriter, status int, code int, data any, message string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(APIResponse{Code: code, Data: data, Msg: message})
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
