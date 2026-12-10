package httpapi

import "net/http"

func (s *Server) registerCustomerAuthRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/auth/login", s.userLogin)
	mux.HandleFunc("POST /api/auth/register", s.userRegister)
	mux.HandleFunc("POST /api/auth/logout", s.userLogout)
	mux.HandleFunc("GET /api/auth/me", s.userMe)
	mux.HandleFunc("PUT /api/auth/profile", s.updateOwnProfile)
	mux.HandleFunc("GET /api/addresses", s.listAddresses)
	mux.HandleFunc("POST /api/addresses", s.saveAddress)
	mux.HandleFunc("POST /api/addresses/default", s.defaultAddress)
	mux.HandleFunc("GET /api/favorites", s.listFavorites)
	mux.HandleFunc("PUT /api/favorites", s.replaceFavorites)
	mux.HandleFunc("GET /api/cart", s.listCart)
	mux.HandleFunc("PUT /api/cart", s.replaceCart)
	mux.HandleFunc("GET /api/notifications", s.listNotices)
	mux.HandleFunc("POST /api/notifications/read", s.readNotices)
}
