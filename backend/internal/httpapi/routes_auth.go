package httpapi

import "net/http"

func (s *Server) registerCustomerAuthRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/auth/login", s.userLogin)
	mux.HandleFunc("POST /api/auth/register", s.userRegister)
	mux.HandleFunc("POST /api/auth/logout", s.userLogout)
	mux.HandleFunc("GET /api/auth/me", s.userMe)
}
